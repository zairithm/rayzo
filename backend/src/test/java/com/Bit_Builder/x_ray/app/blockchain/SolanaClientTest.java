package com.Bit_Builder.x_ray.app.blockchain;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SolanaClientTest {

    private static final HexFormat HEX = HexFormat.of();
    private static final String PROGRAM_ID = "FcsZDye6x3AAWheYgvBrz7MKTzx637M4MiVugrykcAcb";

    @Test
    void base58RoundTrip() {
        assertEquals("11111111111111111111111111111111", Base58.encode(new byte[32]));
        byte[] program = Base58.decode(PROGRAM_ID);
        assertEquals(32, program.length);
        assertEquals(PROGRAM_ID, Base58.encode(program));
    }

    /** RFC 8032 section 7.1, test 1: Ed25519 signature of the empty message. */
    @Test
    void ed25519MatchesRfc8032() {
        byte[] seed = HEX.parseHex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
        byte[] pub = HEX.parseHex("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a");
        byte[] secret = new byte[64];
        System.arraycopy(seed, 0, secret, 0, 32);
        System.arraycopy(pub, 0, secret, 32, 32);

        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < 64; i++) json.append(i == 0 ? "" : ",").append(secret[i] & 0xff);
        SolanaKeypair kp = SolanaKeypair.fromSecret(json.append(']').toString());

        assertEquals("e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b",
                HEX.formatHex(kp.sign(new byte[0])));
        assertEquals(kp.address(), SolanaKeypair.fromSecret(Base58.encode(secret)).address());
    }

    @Test
    void acceptsCopyPasteVariantsOfTheKeyArray() {
        byte[] seed = HEX.parseHex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
        byte[] pub = HEX.parseHex("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a");
        StringBuilder nums = new StringBuilder();
        for (int i = 0; i < 64; i++) nums.append(i == 0 ? "" : ",").append((i < 32 ? seed[i] : pub[i - 32]) & 0xff);
        String expected = SolanaKeypair.fromSecret("[" + nums + "]").address();

        assertEquals(expected, SolanaKeypair.fromSecret(nums.toString()).address());                     // no brackets
        assertEquals(expected, SolanaKeypair.fromSecret("\"[" + nums + "]\"").address());               // quoted
        assertEquals(expected, SolanaKeypair.fromSecret(" [\n" + nums.toString().replace(",", ", ") + "\n] ").address()); // spaced
        assertThrows(IllegalArgumentException.class, () -> SolanaKeypair.fromSecret("1,2,3"));         // too short
    }

    @Test
    void rejectsMismatchedSecret() {
        byte[] secret = new byte[64];
        secret[40] = 1; // public half does not belong to the seed
        assertThrows(RuntimeException.class, () -> SolanaKeypair.fromSecret(Base58.encode(secret)));
    }

    @Test
    void instructionEncoding() {
        byte[] data = SolanaClient.encodeSubmitReport(0.5f, 0.25f, "High", "LOW", 7, "ab");
        // sha256("global:submit_report")[:8], then f32 LE 0.5 / 0.25, borsh strings, u8
        assertEquals(HEX.formatHex(SolanaClient.discriminator("global:submit_report"))
                        + "0000003f" + "0000803e"
                        + "04000000" + HEX.formatHex("High".getBytes())
                        + "03000000" + HEX.formatHex("LOW".getBytes())
                        + "07"
                        + "02000000" + HEX.formatHex("ab".getBytes()),
                HEX.formatHex(data));
    }

    /**
     * Builds the exact transaction the backend sends and simulates it against the deployed program
     * on devnet (no SOL spent, signatures not checked). Run with RAYZO_DEVNET_TEST=1.
     */
    @Test
    @EnabledIfEnvironmentVariable(named = "RAYZO_DEVNET_TEST", matches = "1")
    void simulateSubmitReportOnDevnet() {
        // funded original deploy wallet - only its public key is needed for a simulation
        byte[] payer = Base58.decode("EGp8RXWDEwDsjRM5JGT87XkVoASSvUHUoNh441c9QAux");
        SolanaKeypair report = SolanaKeypair.generate();
        SolanaClient client = new SolanaClient("https://api.devnet.solana.com", PROGRAM_ID, "", "Solana Devnet");

        String hash = "3f".repeat(32);
        byte[] data = SolanaClient.encodeSubmitReport(0.8731f, 0.6412f, "Medium", "HIGH", 30, hash);
        byte[] blockhash = Base58.decode(client.rpc("getLatestBlockhash", List.of(Map.of("commitment", "confirmed")))
                .path("value").path("blockhash").asText());
        byte[] message = SolanaClient.buildMessage(payer, report.publicKey(), Base58.decode(PROGRAM_ID), blockhash, data);
        byte[] reportSig = report.sign(message);
        assertTrue(SolanaKeypair.verify(report.publicKey(), message, reportSig));
        List<byte[]> sigs = new ArrayList<>(List.of(new byte[64], reportSig));
        byte[] tx = SolanaClient.serializeTransaction(message, sigs);

        JsonNode value = client.rpc("simulateTransaction", List.of(Base64.getEncoder().encodeToString(tx), Map.of(
                "encoding", "base64", "sigVerify", false, "replaceRecentBlockhash", true, "commitment", "confirmed",
                "accounts", Map.of("encoding", "base64", "addresses", List.of(report.address()))))).path("value");
        System.out.println("simulate logs: " + value.path("logs"));
        assertTrue(value.path("err").isNull(), "simulation error: " + value.path("err"));

        JsonNode acct = value.path("accounts").get(0);
        assertEquals(PROGRAM_ID, acct.path("owner").asText());
        SolanaClient.OnChainReport r = SolanaClient.decodeReportAccount(
                Base64.getDecoder().decode(acct.path("data").get(0).asText()));
        assertEquals(hash, r.reportHash());
        assertEquals("Medium", r.confidenceLevel());
        assertEquals("HIGH", r.priority());
        assertEquals(30, r.triageScore());
        assertEquals(0.8731f, r.maxProbability());
        assertEquals("EGp8RXWDEwDsjRM5JGT87XkVoASSvUHUoNh441c9QAux", r.authority());
    }
}
