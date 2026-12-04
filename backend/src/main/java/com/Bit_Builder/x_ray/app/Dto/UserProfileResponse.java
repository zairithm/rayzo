package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class UserProfileResponse {
    // common fields
    private String id;              // patient / doctor document id
    private String fullName;
    private String email;
    private String role;

    // doctor specific fields (null if patient)
    private String specialization;
    private String licenceNumber;
    private String hospitalName;
    private int experience;
    private String phone;
    private String verificationStatus;
    private String rejectionReason;

    // patient specific fields (null if doctor)
    private int age;
    private String gender;
    private String bloodGroup;
    private String doctorId;
    private String doctorName;
    private long reportCount;
}
