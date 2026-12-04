package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class LoginResponse {
    private String token;           // short-lived access token (JWT)
    private String role;
    private String fullName;
    private String refreshToken;    // long-lived, rotated on every /auth/refresh
    private long expiresIn;         // access token lifetime in seconds
}
