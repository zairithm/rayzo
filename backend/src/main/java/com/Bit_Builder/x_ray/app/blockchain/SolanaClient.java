package com.Bit_Builder.x_ray.app.blockchain;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * Minimal Solana client for the rayzo_auditlayer Anchor program
 * (solana-program/programs/rayzo_auditlayer/src/lib.rs).
 *
 * The backend is the only component that signs a blockchain transaction (report Fig. 3.4):
 * submit_report creates a new ReportAccount holding the SHA-256 digest of the report plus
 * non-identifying scores, paid for and signed by the backend's wallet.
 */
@Component
@Slf4j
public class SolanaClient {

    static final byte[] SYSTEM_PROGRAM_ID = new byte[32]; // 11111111111111111111111111111111

    @Value("${solana.rpc-url:https://api.devnet.solana.com}")
    private String rpcUrl;

    @Value("${solana.program-id:FcsZDye6x3AAWheYgvBrz7MKTzx637M4MiVugrykcAcb}")
    private String programId;

    @Value("${solana.private-key:}")
    private String privateKey;

    @Value("${solana.network-name:Solana Devnet}")
    private String networkName;

    private SolanaKeypair payer;
    private final ObjectMapper mapper = new ObjectMapper();
    private final RestTemplate rest;

    public record AnchorResult(String signature, String reportAccount, String network, Long blockTime) {}

    public record OnChainReport(float maxProbability, float confidenceScore, String confidenceLevel,
                                String priority, int triageScore, String reportHash, String authority) {}

    public SolanaClient() {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(15_000);
        f.setReadTimeout(30_000);
        this.rest = new RestTemplate(f);
    }

    /** For tests: a client with explicit settings. */
    public SolanaClient(String rpcUrl, String programId, String privateKey, String networkName) {
        this();
        this.rpcUrl = rpcUrl;
        this.programId = programId;
        this.privateKey = privateKey;
        this.networkName = networkName;
        init();
    }

    @PostConstruct
    void init() {
        if (privateKey != null && !privateKey.isBlank()) {
            payer = SolanaKeypair.fromSecret(privateKey);
            log.info("Solana audit layer: wallet {} on {} (program {})", payer.address(), networkName, programId);
        } else {
            log.warn("Solana audit layer: SOLANA_PRIVATE_KEY is not set - reports cannot be anchored");
        }
    }

    public boolean isConfigured() {
        return payer != null;
    }

    public String networkName() {
        return networkName;
    }

    // ------------------------------------------------------------------ anchoring

    /** Calls submit_report and waits for confirmation. triageScore is the u8 stored on chain. */
    public AnchorResult submitReport(float maxProbability, float confidenceScore, String confidenceLevel,
                                     String priority, int triageScore, String reportHash) {
        if (payer == null) throw new IllegalStateException("Solana wallet (SOLANA_PRIVATE_KEY) is not configured");

        SolanaKeypair reportAccount = SolanaKeypair.generate();
        byte[] data = encodeSubmitReport(maxProbability, confidenceScore, confidenceLevel, priority,
                triageScore, reportHash);
        byte[] blockhash = Base58.decode(
                rpc("getLatestBlockhash", List.of(Map.of("commitment", "confirmed")))
                        .path("value").path("blockhash").asText());

        byte[] message = buildMessage(payer.publicKey(), reportAccount.publicKey(), Base58.decode(programId),
                blockhash, data);
        byte[] tx = serializeTransaction(message, List.of(payer.sign(message), reportAccount.sign(message)));

        String signature = rpc("sendTransaction", List.of(Base64.getEncoder().encodeToString(tx),
                Map.of("encoding", "base64", "preflightCommitment", "confirmed"))).asText();

        long slot = waitForConfirmation(signature);
        Long blockTime = null;
        try {
            JsonNode t = rpc("getBlockTime", List.of(slot));
            if (t.isNumber()) blockTime = t.asLong();
        } catch (Exception ignored) {
            // block time is informational only
        }
        if (blockTime == null) blockTime = System.currentTimeMillis() / 1000;
        return new AnchorResult(signature, reportAccount.address(), networkName, blockTime);
    }

    private long waitForConfirmation(String signature) {
        long deadline = System.currentTimeMillis() + 45_000;
        while (System.currentTimeMillis() < deadline) {
            JsonNode status = rpc("getSignatureStatuses", List.of(List.of(signature))).path("value").get(0);
            if (status != null && !status.isNull()) {
                if (!status.path("err").isNull() && !status.path("err").isMissingNode()) {
                    throw new IllegalStateException("Solana transaction failed: " + status.path("err"));
                }
                String c = status.path("confirmationStatus").asText("");
                if (c.equals("confirmed") || c.equals("finalized")) return status.path("slot").asLong();
            }
            try {
                Thread.sleep(800);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("Interrupted while waiting for confirmation");
            }
        }
        throw new IllegalStateException("Timed out waiting for Solana confirmation of " + signature);
    }

    // ------------------------------------------------------------------ verification

    /** Reads a ReportAccount back from the chain; null if it does not exist. */
    public OnChainReport readReport(String reportAccount) {
        JsonNode value = rpc("getAccountInfo", List.of(reportAccount,
                Map.of("encoding", "base64", "commitment", "confirmed"))).path("value");
        if (value.isNull() || value.isMissingNode()) return null;
        if (!programId.equals(value.path("owner").asText())) {
            throw new IllegalStateException("Account is not owned by the RAYZO audit program");
        }
        return decodeReportAccount(Base64.getDecoder().decode(value.path("data").get(0).asText()));
    }

    // ------------------------------------------------------------------ encoding (Anchor / Borsh / Solana wire format)

    static byte[] discriminator(String name) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(name.getBytes(StandardCharsets.UTF_8));
            return Arrays.copyOf(h, 8);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static byte[] encodeSubmitReport(float maxProbability, float confidenceScore, String confidenceLevel,
                                     String priority, int triageScore, String reportHash) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.writeBytes(discriminator("global:submit_report"));
        ByteBuffer f = ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN);
        f.putFloat(maxProbability).putFloat(confidenceScore);
        out.writeBytes(f.array());
        writeString(out, confidenceLevel);
        writeString(out, priority);
        out.write(triageScore & 0xff);
        writeString(out, reportHash);
        return out.toByteArray();
    }

    private static void writeString(ByteArrayOutputStream out, String s) {
        byte[] b = s.getBytes(StandardCharsets.UTF_8);
        out.writeBytes(ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(b.length).array());
        out.writeBytes(b);
    }

    static void writeCompactU16(ByteArrayOutputStream out, int value) {
        int v = value;
        while (true) {
            int b = v & 0x7f;
            v >>= 7;
            if (v == 0) {
                out.write(b);
                return;
            }
            out.write(b | 0x80);
        }
    }

    /**
     * Legacy message with accounts [payer (w,s), report (w,s), system program (r), audit program (r)]
     * and one instruction: submit_report(report, user=payer, system_program).
     */
    static byte[] buildMessage(byte[] payer, byte[] report, byte[] program, byte[] blockhash, byte[] data) {
        ByteArrayOutputStream m = new ByteArrayOutputStream();
        m.write(2);  // required signatures
        m.write(0);  // read-only signed
        m.write(2);  // read-only unsigned
        writeCompactU16(m, 4);
        m.writeBytes(payer);
        m.writeBytes(report);
        m.writeBytes(SYSTEM_PROGRAM_ID);
        m.writeBytes(program);
        m.writeBytes(blockhash);
        writeCompactU16(m, 1);          // one instruction
        m.write(3);                     // program id index
        writeCompactU16(m, 3);
        m.write(1);                     // report
        m.write(0);                     // user (payer)
        m.write(2);                     // system program
        writeCompactU16(m, data.length);
        m.writeBytes(data);
        return m.toByteArray();
    }

    static byte[] serializeTransaction(byte[] message, List<byte[]> signatures) {
        ByteArrayOutputStream t = new ByteArrayOutputStream();
        writeCompactU16(t, signatures.size());
        signatures.forEach(t::writeBytes);
        t.writeBytes(message);
        return t.toByteArray();
    }

    static OnChainReport decodeReportAccount(byte[] data) {
        ByteBuffer b = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
        b.position(8); // account discriminator
        float max = b.getFloat();
        float conf = b.getFloat();
        String level = readString(b);
        String priority = readString(b);
        int triage = b.get() & 0xff;
        String hash = readString(b);
        byte[] authority = new byte[32];
        b.get(authority);
        return new OnChainReport(max, conf, level, priority, triage, hash, Base58.encode(authority));
    }

    private static String readString(ByteBuffer b) {
        int len = b.getInt();
        byte[] s = new byte[len];
        b.get(s);
        return new String(s, StandardCharsets.UTF_8);
    }

    // ------------------------------------------------------------------ JSON-RPC

    JsonNode rpc(String method, List<?> params) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        Map<String, Object> body = Map.of("jsonrpc", "2.0", "id", 1, "method", method, "params", params);
        String raw = rest.postForObject(rpcUrl, new HttpEntity<>(body, headers), String.class);
        try {
            JsonNode node = mapper.readTree(raw);
            if (node.has("error")) {
                throw new IllegalStateException("Solana RPC " + method + " failed: " + node.get("error"));
            }
            return node.path("result");
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Bad Solana RPC response for " + method, e);
        }
    }
}
