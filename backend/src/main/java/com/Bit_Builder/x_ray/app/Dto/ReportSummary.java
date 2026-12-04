package com.Bit_Builder.x_ray.app.Dto;

import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
import com.Bit_Builder.x_ray.app.enums.Severity;
import com.Bit_Builder.x_ray.app.enums.Status;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** Light version of a report for history lists and trend charts (no images). */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class ReportSummary {
    private String reportId;
    private LocalDateTime uploadedAt;
    private Status status;
    private Severity severity;
    private String priority;
    private Double triageScore;
    private Double confidenceScore;
    private String confidenceLevel;
    private Map<String, Double> probabilities;
    private List<String> detectedDiseases;
    private String diagnosis;
    private boolean signed;
    private String signedByName;
    private AnchorStatus anchorStatus;

    public static ReportSummary from(XRayReport r) {
        ReportSummary s = new ReportSummary();
        s.setReportId(r.getId());
        s.setUploadedAt(r.getUploadedAt());
        s.setStatus(r.getStatus());
        s.setSeverity(r.getSeverity());
        AiResult ai = r.getAiResult();
        if (ai != null) {
            s.setPriority(ai.getPriority());
            s.setTriageScore(ai.getTriageScore());
            s.setConfidenceScore(ai.getConfidenceScore());
            s.setConfidenceLevel(ai.getConfidenceLevel());
            s.setProbabilities(ai.getProbabilities());
            s.setDetectedDiseases(ai.getDetectedDiseases());
        }
        s.setDiagnosis(r.getDiagnosis());
        s.setSigned(r.isSigned());
        s.setSignedByName(r.getSignedByName());
        s.setAnchorStatus(r.getAnchorStatus() != null ? r.getAnchorStatus()
                : r.getTransactionHash() != null ? AnchorStatus.ANCHORED : null);
        return s;
    }
}
