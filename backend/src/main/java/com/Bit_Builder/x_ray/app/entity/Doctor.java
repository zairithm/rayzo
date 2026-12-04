package com.Bit_Builder.x_ray.app.entity;

import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.Transient;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "doctors")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Doctor {
    @Id
    private String id;
    private String userId;
    // filled in from the users collection when listed, not stored
    @Transient
    private String fullName;
    private String specialization;
    private String licenceNumber;
    private String hospitalName;
    private int experience;
    private String phone;

    // licence verification by an admin (null on documents created before this field = PENDING)
    private VerificationStatus verificationStatus;
    private String rejectionReason;
    private LocalDateTime verifiedAt;

    public boolean isApproved() {
        return verificationStatus == VerificationStatus.APPROVED;
    }
}
