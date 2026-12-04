package com.Bit_Builder.x_ray.app.entity;

import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
import com.Bit_Builder.x_ray.app.enums.Severity;
import com.Bit_Builder.x_ray.app.enums.Status;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "xray_report")
@Data
@AllArgsConstructor
@NoArgsConstructor
public class XRayReport {
    @Id
    private String id;
    @Indexed
    private String patientId;
    @Indexed
    private String doctorId;
    private String uploadedBy;          // PATIENT | DOCTOR

    // original X-ray, stored in MongoDB GridFS
    private String imageUrl;            // API path the frontend fetches the image from
    private String imageFileId;         // GridFS file id
    private String imageContentType;
    private String imageSha256;         // part of the v2 report hash
    private Integer imageWidth;
    private Integer imageHeight;

    //object of result got from AI
    private AiResult aiResult;
    private Status status;
    private Severity severity;
    private String doctorNotes;
    private String diagnosis;
    private LocalDateTime uploadedAt;
    private LocalDateTime updatedAt;

    // hash format: null/1 = AI fields only, 2 = AI fields + SHA-256 of the original image
    private Integer hashVersion;

    // blockchain audit trail of the AI report (Solana)
    private AnchorStatus anchorStatus;
    private int anchorAttempts;
    private String lastAnchorError;
    private String transactionHash;
    private String reportAccount;
    private String blockchainNetwork;
    private Long blockchainTimestamp;

    // doctor sign-off - "Signed by Dr. X", sealed on chain as a second hash
    private String signedByDoctorId;
    private String signedByName;
    private String signedByLicence;
    private LocalDateTime signedAt;
    private Long signedAtEpochMs;       // the value hashed (timezone-independent)
    private String signoffHash;
    private AnchorStatus signoffAnchorStatus;
    private int signoffAnchorAttempts;
    private String signoffLastError;
    private String signoffTransactionHash;
    private String signoffAccount;
    private Long signoffBlockchainTimestamp;

    public boolean isSigned() {
        return signedAt != null;
    }
}
