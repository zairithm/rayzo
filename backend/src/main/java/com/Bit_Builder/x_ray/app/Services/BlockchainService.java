package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;

/**
 * Blockchain audit layer: SHA-256 of the issued report, anchored in the rayzo_auditlayer
 * Anchor program on Solana (the AI service holds the Solana client and signs the transaction).
 * No patient data ever leaves the backend - only the digest and non-identifying scores.
 */
@Service
@Slf4j
public class BlockchainService {

    @Autowired
    @Lazy
    private AiService aiService;

    @Value("${blockchain.enabled:true}")
    private boolean enabled;

    /** When true, a failed anchor blocks report creation (the behaviour described in the report). */
    @Value("${blockchain.required:false}")
    private boolean required;

    @Value("${ai.internal-key:}")
    private String internalKey;

    /** Canonical string of the AI part of the report - must stay stable to allow re-verification. */
    public String canonical(XRayReport report) {
        AiResult ai = report.getAiResult();
        StringBuilder sb = new StringBuilder();
        sb.append("rayzo-report-v1|").append(report.getId())
          .append('|').append(report.getPatientId());
        new TreeMap<>(ai.getProbabilities()).forEach((k, v) -> sb.append('|').append(k).append('=').append(v));
        sb.append("|max=").append(ai.getMaxConfidence())
          .append("|conf=").append(ai.getConfidenceScore())
          .append("|level=").append(ai.getConfidenceLevel())
          .append("|triage=").append(ai.getTriageScore())
          .append("|priority=").append(ai.getPriority())
          .append("|note=").append(sha256(ai.getClinicianNote() == null ? "" : ai.getClinicianNote()));
        return sb.toString();
    }

    public String computeReportHash(XRayReport report) {
        return sha256(canonical(report));
    }

    public static String sha256(String text) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private HttpHeaders jsonHeaders() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (internalKey != null && !internalKey.isBlank()) {
            headers.set("X-Internal-Key", internalKey);
        }
        return headers;
    }

    /** Anchors the report hash on Solana and records tx signature / account / time on the report. */
    @SuppressWarnings("unchecked")
    public void anchor(XRayReport report) {
        if (!enabled) return;
        AiResult ai = report.getAiResult();
        Map<String, Object> body = new HashMap<>();
        body.put("report_hash", ai.getReportHash());
        body.put("max_probability", ai.getMaxConfidence());
        body.put("confidence_score", ai.getConfidenceScore() == null ? 0 : ai.getConfidenceScore());
        body.put("confidence_level", ai.getConfidenceLevel() == null ? "" : ai.getConfidenceLevel());
        body.put("priority", ai.getPriority() == null ? "" : ai.getPriority());
        body.put("triage_score", ai.getTriageScore() == null ? 0 : ai.getTriageScore());
        try {
            Map<String, Object> res = aiService.restTemplate().postForObject(
                    aiService.baseUrl() + "/anchor", new HttpEntity<>(body, jsonHeaders()), Map.class);
            if (res == null) throw new IllegalStateException("empty response");
            report.setTransactionHash((String) res.get("transaction_hash"));
            report.setReportAccount((String) res.get("report_account"));
            report.setBlockchainNetwork((String) res.get("network"));
            Object ts = res.get("block_timestamp");
            report.setBlockchainTimestamp(ts instanceof Number n ? n.longValue() : null);
            log.info("Report {} anchored on {}: {}", report.getId(), report.getBlockchainNetwork(),
                    report.getTransactionHash());
        } catch (Exception e) {
            if (required) {
                throw new IllegalStateException("Blockchain anchoring failed: " + e.getMessage(), e);
            }
            log.warn("Blockchain anchoring skipped for report {}: {}", report.getId(), e.getMessage());
        }
    }

    /** Recomputes the hash of the stored report and compares it with the value held on chain. */
    @SuppressWarnings("unchecked")
    public VerifyResponse verify(XRayReport report) {
        VerifyResponse v = new VerifyResponse();
        v.setTransactionHash(report.getTransactionHash());
        v.setReportAccount(report.getReportAccount());
        v.setBlockchainNetwork(report.getBlockchainNetwork());
        v.setBlockchainTimestamp(report.getBlockchainTimestamp());

        String computed = computeReportHash(report);
        v.setComputedHash(computed);
        v.setStoredHash(report.getAiResult() == null ? null : report.getAiResult().getReportHash());

        if (report.getReportAccount() == null) {
            v.setVerified(false);
            v.setMessage("This report was not anchored on the blockchain.");
            return v;
        }
        try {
            Map<String, Object> onChain = aiService.restTemplate().getForObject(
                    aiService.baseUrl() + "/verify/" + report.getReportAccount(), Map.class);
            String chainHash = onChain == null ? null : (String) onChain.get("report_hash");
            v.setOnChainHash(chainHash);
            boolean ok = computed.equals(chainHash);
            v.setVerified(ok);
            v.setMessage(ok
                    ? "Report matches the hash stored on the blockchain - it has not been altered."
                    : "Report does NOT match the blockchain record - it may have been altered.");
        } catch (Exception e) {
            v.setVerified(false);
            v.setMessage("Could not reach the blockchain to verify right now: " + e.getMessage());
        }
        return v;
    }
}
