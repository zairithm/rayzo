package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.LoginRequest;
import com.Bit_Builder.x_ray.app.Dto.LoginResponse;
import com.Bit_Builder.x_ray.app.Dto.RefreshRequest;
import com.Bit_Builder.x_ray.app.Dto.RegisterRequest;
import com.Bit_Builder.x_ray.app.Services.AuthService;
import com.Bit_Builder.x_ray.app.security.RateLimits;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/auth")
@Tag(name = "Auth", description = "Register, login, refresh and logout")
public class AuthController {

    @Autowired
    private AuthService authService;
    @Autowired
    private RateLimits rateLimits;

    @PostMapping("/register")
    @Operation(summary = "Register User", description = "Register as Doctor or Patient. Password: 8+ chars with a letter and a number. Doctors wait for admin licence verification.")
    public ResponseEntity<Map<String, Object>> register(@RequestBody RegisterRequest request, HttpServletRequest http) {
        rateLimits.register(RateLimits.clientIp(http));
        return new ResponseEntity<>(authService.register(request), HttpStatus.CREATED);
    }

    @PostMapping("/log-in")
    @Operation(summary = "Login", description = "Returns a short-lived access token, a refresh token, role and fullName. Rate limited.")
    public LoginResponse login(@RequestBody LoginRequest request, HttpServletRequest http) {
        return authService.logIn(request, RateLimits.clientIp(http));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Refresh session", description = "Exchanges a refresh token for a new access + refresh token (rotation).")
    public LoginResponse refresh(@RequestBody RefreshRequest request) {
        return authService.refresh(request.getRefreshToken());
    }

    @PostMapping("/logout")
    @Operation(summary = "Logout", description = "Revokes the given refresh token.")
    public Map<String, String> logout(@RequestBody(required = false) RefreshRequest request) {
        authService.logout(request == null ? null : request.getRefreshToken());
        return Map.of("message", "Logged out");
    }

    @GetMapping("/verify-email")
    @Operation(summary = "Confirm e-mail", description = "Confirms the e-mail address with the token sent by mail.")
    public Map<String, String> verifyEmail(@RequestParam String token) {
        return Map.of("message", authService.confirmEmail(token));
    }
}
