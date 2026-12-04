package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class AdminUserItem {
    private String id;
    private String fullName;
    private String email;
    private String role;
    private LocalDateTime createdAt;
    private boolean emailVerified;
    private String verificationStatus;   // doctors only
    private Long reportCount;            // patients only
}
