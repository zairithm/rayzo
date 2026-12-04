package com.Bit_Builder.x_ray.app.Dto;

import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class AdminDoctorItem {
    private String id;
    private String fullName;
    private String email;
    private String licenceNumber;
    private String specialization;
    private String hospitalName;
    private int experience;
    private String phone;
    private VerificationStatus verificationStatus;
    private String rejectionReason;
    private LocalDateTime registeredAt;
    private LocalDateTime verifiedAt;
    private long patientCount;
}
