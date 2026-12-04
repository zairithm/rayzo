package com.Bit_Builder.x_ray.app.Dto;

import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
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
    private LocalDateTime uploadedAt;
    private Status status;
    private Severity severity;
    private AiResult aiResult;

    // patient sees these
    private String doctorName;      // instead of raw doctorId
    private String diagnosis;       // final diagnosis
    private String doctorNotes;     // doctor's notes

    // doctor sees these (null for patient)
    private String patientName;     // instead of raw patientId
    private String patientAge;
    private String bloodGroup;

    // blockchain audit trail
    private String transactionHash;
    private String reportAccount;
    private String blockchainNetwork;
    private Long blockchainTimestamp;

    public static ReportResponse from(XRayReport report) {
        ReportResponse response = new ReportResponse();
        response.setReportId(report.getId());
        response.setUploadedAt(report.getUploadedAt());
        response.setStatus(report.getStatus());
        response.setSeverity(report.getSeverity());
        response.setAiResult(report.getAiResult());
        response.setDiagnosis(report.getDiagnosis());
        response.setDoctorNotes(report.getDoctorNotes());
        response.setTransactionHash(report.getTransactionHash());
        response.setReportAccount(report.getReportAccount());
        response.setBlockchainNetwork(report.getBlockchainNetwork());
        response.setBlockchainTimestamp(report.getBlockchainTimestamp());
        return response;
    }
}
