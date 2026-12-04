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

@Data
@AllArgsConstructor
@NoArgsConstructor
public class ReportResponse {
    // common fields — both doctor and patient see these
    private String reportId;
    private String patientId;
    private LocalDateTime uploadedAt;
    private LocalDateTime updatedAt;
    private String uploadedBy;
    private Status status;
    private Severity severity;
    private AiResult aiResult;
    private boolean hasImage;
    private Integer imageWidth;
    private Integer imageHeight;
    private Integer hashVersion;

    // patient sees these
    private String doctorName;      // instead of raw doctorId
    private String diagnosis;       // final diagnosis
    private String doctorNotes;     // doctor's notes

    // doctor sees these (null for patient)
    private String patientName;     // instead of raw patientId
    private String patientAge;
    private String bloodGroup;

    // blockchain audit trail
    private AnchorStatus anchorStatus;
    private String transactionHash;
    private String reportAccount;
    private String blockchainNetwork;
    private Long blockchainTimestamp;

    // doctor sign-off
    private boolean signed;
    private String signedByName;
    private String signedByLicence;
    private LocalDateTime signedAt;
    private String signoffHash;
    private AnchorStatus signoffAnchorStatus;
    private String signoffTransactionHash;
    private String signoffAccount;
    private Long signoffBlockchainTimestamp;

    public static ReportResponse from(XRayReport report) {
        ReportResponse r = new ReportResponse();
        r.setReportId(report.getId());
        r.setPatientId(report.getPatientId());
        r.setUploadedAt(report.getUploadedAt());
        r.setUpdatedAt(report.getUpdatedAt());
        r.setUploadedBy(report.getUploadedBy());
        r.setStatus(report.getStatus());
        r.setSeverity(report.getSeverity());
        r.setAiResult(report.getAiResult());
        r.setHasImage(report.getImageFileId() != null);
        r.setImageWidth(report.getImageWidth());
        r.setImageHeight(report.getImageHeight());
        r.setHashVersion(report.getHashVersion() == null ? 1 : report.getHashVersion());
        r.setDiagnosis(report.getDiagnosis());
        r.setDoctorNotes(report.getDoctorNotes());
        r.setAnchorStatus(report.getAnchorStatus() != null ? report.getAnchorStatus()
                : report.getTransactionHash() != null ? AnchorStatus.ANCHORED : null);
        r.setTransactionHash(report.getTransactionHash());
        r.setReportAccount(report.getReportAccount());
        r.setBlockchainNetwork(report.getBlockchainNetwork());
        r.setBlockchainTimestamp(report.getBlockchainTimestamp());
        r.setSigned(report.isSigned());
        r.setSignedByName(report.getSignedByName());
        r.setSignedByLicence(report.getSignedByLicence());
        r.setSignedAt(report.getSignedAt());
        r.setSignoffHash(report.getSignoffHash());
        r.setSignoffAnchorStatus(report.getSignoffAnchorStatus());
        r.setSignoffTransactionHash(report.getSignoffTransactionHash());
        r.setSignoffAccount(report.getSignoffAccount());
        r.setSignoffBlockchainTimestamp(report.getSignoffBlockchainTimestamp());
        return r;
    }
}
