package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.blockchain.SolanaClient;
import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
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
 * Blockchain audit layer (report sections 4.3.3, 4.4.7, 3.10): SHA-256 digests anchored by the
 * backend in the rayzo_auditlayer Anchor program on Solana. Two digests per report:
 * <ol>
 *   <li>the AI report (v2 also covers the SHA-256 of the original X-ray image), written at upload;</li>
 *   <li>the doctor's sign-off (diagnosis, notes, doctor, time), written when the doctor finalizes.</li>
 * </ol>
 * Only digests and non-identifying scores leave the backend - never patient data.
 */
@Service
@Slf4j
public class BlockchainService {

    /** Labels used in submit_report for a sign-off record (the program stores them as strings). */
    public static final String SIGNOFF_LEVEL = "SIGNOFF";
    public static final String SIGNOFF_PRIORITY = "FINAL";
    public static final int CURRENT_HASH_VERSION = 2;

    @Autowired
    private SolanaClient solana;

    @Autowired
    private ImageStorageService imageStorage;

    @Value("${blockchain.enabled:true}")
    private boolean enabled;

    /**
     * true (default, as in report section 3.10): the digest is anchored before the report is
     * written, so no report can exist in the database without an on-chain witness - a ledger
     * outage blocks report creation. false: save the report with anchorStatus=PENDING and let the
     * retry queue anchor it once the ledger is reachable again.
     */
    @Value("${blockchain.required:true}")
    private boolean required;

    @Value("${blockchain.retry-max-attempts:30}")
    private int maxAttempts;

    public boolean isEnabled() {
        return enabled;
    }

    public boolean isRequired() {
        return required;
    }

    // ------------------------------------------------------------------ hashing

    /** Canonical string of the AI part of the report - must stay stable to allow re-verification. */
    public String canonical(XRayReport report) {
        int version = report.getHashVersion() == null ? 1 : report.getHashVersion();
        AiResult ai = report.getAiResult();
        StringBuilder sb = new StringBuilder();
        sb.append("rayzo-report-v").append(version).append('|').append(report.getId())
          .append('|').append(report.getPatientId());
        new TreeMap<>(ai.getProbabilities()).forEach((k, v) -> sb.append('|').append(k).append('=').append(v));
        sb.append("|max=").append(ai.getMaxConfidence())
          .append("|conf=").append(ai.getConfidenceScore())
          .append("|level=").append(ai.getConfidenceLevel())
          .append("|triage=").append(ai.getTriageScore())
          .append("|priority=").append(ai.getPriority())
          .append("|note=").append(sha256(ai.getClinicianNote() == null ? "" : ai.getClinicianNote()));
        if (version >= 2) {
            sb.append("|image=").append(report.getImageSha256());
        }
        return sb.toString();
    }

    public String computeReportHash(XRayReport report) {
        return sha256(canonical(report));
    }

    /** Canonical string of the doctor's sign-off; chained to the AI report hash. */
    public String signoffCanonical(XRayReport report) {
        return "rayzo-signoff-v1|" + report.getId()
                + "|report=" + (report.getAiResult() == null ? "" : report.getAiResult().getReportHash())
                + "|doctor=" + report.getSignedByDoctorId()
                + "|name=" + report.getSignedByName()
                + "|licence=" + report.getSignedByLicence()
                + "|diagnosis=" + sha256(report.getDiagnosis() == null ? "" : report.getDiagnosis())
                + "|notes=" + sha256(report.getDoctorNotes() == null ? "" : report.getDoctorNotes())
                + "|signedAt=" + report.getSignedAtEpochMs();
    }

    public String computeSignoffHash(XRayReport report) {
        return sha256(signoffCanonical(report));
    }

    public static String sha256(String text) {
        return sha256(text.getBytes(StandardCharsets.UTF_8));
    }

    public static String sha256(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Stored on chain as u8: triage score (0..1 after the UT-04 fix, legacy -0.5..1) x 100, clamped to 0..255. */
    static int triageToU8(Double triageScore) {
        if (triageScore == null) return 0;
        return (int) Math.max(0, Math.min(255, Math.round(triageScore * 100)));
    }

    private static String cut(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String shortError(Exception e) {
        String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        return m.length() > 300 ? m.substring(0, 300) : m;
    }

    // ------------------------------------------------------------------ writing

    private SolanaClient.AnchorResult submit(XRayReport report, String level, String priority, String hash) throws Exception {
        AiResult ai = report.getAiResult();
        return solana.submitReport(
                (float) ai.getMaxConfidence(),
                ai.getConfidenceScore() == null ? 0f : ai.getConfidenceScore().floatValue(),
                cut(level, 16),
                cut(priority, 10),
                triageToU8(ai.getTriageScore()),
                hash);
    }

    /** Writes the AI report hash on chain and records tx / account / block time. Throws only in strict mode. */
    public void anchor(XRayReport report) {
        if (!enabled) {
            report.setAnchorStatus(AnchorStatus.DISABLED);
            return;
        }
        try {
            applyReportAnchor(report);
        } catch (Exception e) {
            if (required) {
                throw new IllegalStateException(
                        "Report not saved: blockchain anchoring failed (" + shortError(e) + ")", e);
            }
            report.setAnchorStatus(AnchorStatus.PENDING);
            report.setAnchorAttempts(1);
            report.setLastAnchorError(shortError(e));
            log.warn("Anchoring of report {} queued for retry: {}", report.getId(), e.getMessage());
        }
    }

    private void applyReportAnchor(XRayReport report) throws Exception {
        AiResult ai = report.getAiResult();
        SolanaClient.AnchorResult res = submit(report, ai.getConfidenceLevel(), ai.getPriority(), ai.getReportHash());
        report.setTransactionHash(res.signature());
        report.setReportAccount(res.reportAccount());
        report.setBlockchainNetwork(res.network());
        report.setBlockchainTimestamp(res.blockTime());
        report.setAnchorStatus(AnchorStatus.ANCHORED);
        report.setLastAnchorError(null);
        log.info("Report {} anchored on {}: {}", report.getId(), res.network(), res.signature());
    }

    /** Writes the sign-off hash on chain. Throws only in strict mode (the sign-off is then not saved). */
    public void anchorSignoff(XRayReport report) {
        if (!enabled) {
            report.setSignoffAnchorStatus(AnchorStatus.DISABLED);
            return;
        }
        try {
            applySignoffAnchor(report);
        } catch (Exception e) {
            if (required) {
                throw new IllegalStateException(
                        "Report not signed: blockchain anchoring of the sign-off failed (" + shortError(e) + ")", e);
            }
            report.setSignoffAnchorStatus(AnchorStatus.PENDING);
            report.setSignoffAnchorAttempts(1);
            report.setSignoffLastError(shortError(e));
            log.warn("Anchoring of sign-off {} queued for retry: {}", report.getId(), e.getMessage());
        }
    }

    private void applySignoffAnchor(XRayReport report) throws Exception {
        SolanaClient.AnchorResult res = submit(report, SIGNOFF_LEVEL, SIGNOFF_PRIORITY, report.getSignoffHash());
        report.setSignoffTransactionHash(res.signature());
        report.setSignoffAccount(res.reportAccount());
        report.setSignoffBlockchainTimestamp(res.blockTime());
        if (report.getBlockchainNetwork() == null) report.setBlockchainNetwork(res.network());
        report.setSignoffAnchorStatus(AnchorStatus.ANCHORED);
        report.setSignoffLastError(null);
        log.info("Sign-off of report {} anchored: {}", report.getId(), res.signature());
    }

    /** One retry of a queued AI-report anchor. Returns true when it reached the chain. */
    public boolean retryReport(XRayReport report) {
        try {
            applyReportAnchor(report);
            return true;
        } catch (Exception e) {
            report.setAnchorAttempts(report.getAnchorAttempts() + 1);
            report.setLastAnchorError(shortError(e));
            if (report.getAnchorAttempts() >= maxAttempts) report.setAnchorStatus(AnchorStatus.FAILED);
            return false;
        }
    }

    /** One retry of a queued sign-off anchor. Returns true when it reached the chain. */
    public boolean retrySignoff(XRayReport report) {
        try {
            applySignoffAnchor(report);
            return true;
        } catch (Exception e) {
            report.setSignoffAnchorAttempts(report.getSignoffAnchorAttempts() + 1);
            report.setSignoffLastError(shortError(e));
            if (report.getSignoffAnchorAttempts() >= maxAttempts) report.setSignoffAnchorStatus(AnchorStatus.FAILED);
            return false;
        }
    }

    // ------------------------------------------------------------------ verification

    /** Recomputes both hashes of the stored report and compares them with the values held on chain. */
    public VerifyResponse verify(XRayReport report) {
        VerifyResponse v = new VerifyResponse();
        v.setTransactionHash(report.getTransactionHash());
        v.setReportAccount(report.getReportAccount());
        v.setBlockchainNetwork(report.getBlockchainNetwork());
        v.setBlockchainTimestamp(report.getBlockchainTimestamp());
        v.setHashVersion(report.getHashVersion() == null ? 1 : report.getHashVersion());

        String computed = computeReportHash(report);
        v.setComputedHash(computed);
        v.setStoredHash(report.getAiResult() == null ? null : report.getAiResult().getReportHash());

        // the original image must still hash to the value that is part of the v2 report hash
        if (report.getImageFileId() != null && report.getImageSha256() != null) {
            v.setImageIntact(imageStorage.load(report.getImageFileId())
                    .map(img -> sha256(img.bytes()).equals(report.getImageSha256()))
                    .orElse(false));
        }

        if (report.getReportAccount() == null) {
            v.setVerified(false);
            v.setMessage(report.getAnchorStatus() == AnchorStatus.PENDING
                    ? "Blockchain anchoring is queued - the ledger was unreachable. It will be retried automatically."
                    : "This report was not anchored on the blockchain.");
        } else {
            try {
                SolanaClient.OnChainReport onChain = solana.readReport(report.getReportAccount());
                String chainHash = onChain == null ? null : onChain.reportHash();
                v.setOnChainHash(chainHash);
                boolean ok = computed.equals(chainHash) && !Boolean.FALSE.equals(v.getImageIntact());
                v.setVerified(ok);
                if (ok) {
                    v.setMessage("Report matches the hash stored on the blockchain - it has not been altered.");
                } else if (computed.equals(chainHash)) {
                    v.setMessage("The report data matches the blockchain, but the stored X-ray image does NOT - it may have been replaced.");
                } else {
                    v.setMessage("Report does NOT match the blockchain record - it may have been altered.");
                }
            } catch (Exception e) {
                v.setVerified(false);
                v.setMessage("Could not reach the blockchain to verify right now: " + e.getMessage());
            }
        }

        v.setSigned(report.isSigned());
        if (report.isSigned()) {
            v.setSignedByName(report.getSignedByName());
            v.setSignedAt(report.getSignedAt());
            v.setSignoffTransactionHash(report.getSignoffTransactionHash());
            String signoffComputed = computeSignoffHash(report);
            v.setSignoffComputedHash(signoffComputed);
            if (report.getSignoffAccount() == null) {
                v.setSignoffVerified(false);
                v.setSignoffMessage(report.getSignoffAnchorStatus() == AnchorStatus.PENDING
                        ? "Sign-off anchoring is queued and will be retried automatically."
                        : "The doctor's sign-off was not anchored on the blockchain.");
            } else {
                try {
                    SolanaClient.OnChainReport onChain = solana.readReport(report.getSignoffAccount());
                    String chainHash = onChain == null ? null : onChain.reportHash();
                    v.setSignoffOnChainHash(chainHash);
                    boolean ok = signoffComputed.equals(chainHash);
                    v.setSignoffVerified(ok);
                    v.setSignoffMessage(ok
                            ? "The doctor's diagnosis and signature match the blockchain record."
                            : "The diagnosis or signature does NOT match the blockchain record - it may have been altered.");
                } catch (Exception e) {
                    v.setSignoffVerified(false);
                    v.setSignoffMessage("Could not reach the blockchain to verify the sign-off: " + e.getMessage());
                }
            }
        }
        return v;
    }
}
