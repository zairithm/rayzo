package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.blockchain.SolanaClient;
import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.TreeMap;

/**
 * Blockchain audit layer (report sections 4.3.3, 4.4.7, 3.10): SHA-256 digest of the issued
 * report, anchored by the backend in the rayzo_auditlayer Anchor program on Solana.
 * Only the digest and non-identifying scores leave the backend - never patient data.
 */
@Service
@Slf4j
public class BlockchainService {

    @Autowired
    private SolanaClient solana;

    @Value("${blockchain.enabled:true}")
    private boolean enabled;

    /**
     * true (default, as in report section 3.10): the digest is anchored before the report is
     * written, so no report can exist in the database without an on-chain witness - a ledger
     * outage blocks report creation. false: save the report anyway and log a warning.
     */
    @Value("${blockchain.required:true}")
    private boolean required;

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

    /** Stored on chain as u8: triage score (-0.5..1.0) x 100, clamped to 0..255. */
    static int triageToU8(Double triageScore) {
        if (triageScore == null) return 0;
        return (int) Math.max(0, Math.min(255, Math.round(triageScore * 100)));
    }

    private static String cut(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    /** Anchors the report hash on Solana and records tx signature / account / block time on the report. */
    public void anchor(XRayReport report) {
        if (!enabled) return;
        AiResult ai = report.getAiResult();
        try {
            SolanaClient.AnchorResult res = solana.submitReport(
                    (float) ai.getMaxConfidence(),
                    ai.getConfidenceScore() == null ? 0f : ai.getConfidenceScore().floatValue(),
                    cut(ai.getConfidenceLevel(), 16),
                    cut(ai.getPriority(), 10),
                    triageToU8(ai.getTriageScore()),
                    ai.getReportHash());
            report.setTransactionHash(res.signature());
            report.setReportAccount(res.reportAccount());
            report.setBlockchainNetwork(res.network());
            report.setBlockchainTimestamp(res.blockTime());
            log.info("Report {} anchored on {}: {}", report.getId(), res.network(), res.signature());
        } catch (Exception e) {
            if (required) {
                throw new IllegalStateException(
                        "Report not saved: blockchain anchoring failed (" + e.getMessage() + ")", e);
            }
            log.warn("Blockchain anchoring skipped for report {}: {}", report.getId(), e.getMessage());
        }
    }

    /** Recomputes the hash of the stored report and compares it with the value held on chain. */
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
            SolanaClient.OnChainReport onChain = solana.readReport(report.getReportAccount());
            String chainHash = onChain == null ? null : onChain.reportHash();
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
