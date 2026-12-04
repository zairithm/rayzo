package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.AdminDoctorItem;
import com.Bit_Builder.x_ray.app.Dto.AdminStats;
import com.Bit_Builder.x_ray.app.Dto.AdminUserItem;
import com.Bit_Builder.x_ray.app.Dto.RejectRequest;
import com.Bit_Builder.x_ray.app.Services.AdminService;
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@Tag(name = "Admin", description = "Doctor licence verification, users and platform stats")
public class AdminController {

    @Autowired
    private AdminService adminService;

    @Operation(summary = "Platform stats")
    @GetMapping("/stats")
    public AdminStats stats() {
        return adminService.stats();
    }

    @Operation(summary = "Doctors", description = "Optional ?status=PENDING|APPROVED|REJECTED")
    @GetMapping("/doctors")
    public List<AdminDoctorItem> doctors(@RequestParam(required = false) VerificationStatus status) {
        return adminService.doctors(status);
    }

    @Operation(summary = "Approve a doctor's licence")
    @PostMapping("/doctors/{doctorId}/approve")
    public Map<String, String> approve(@PathVariable String doctorId) {
        return Map.of("message", adminService.approve(doctorId));
    }

    @Operation(summary = "Reject a doctor's licence")
    @PostMapping("/doctors/{doctorId}/reject")
    public Map<String, String> reject(@PathVariable String doctorId, @RequestBody(required = false) RejectRequest request) {
        return Map.of("message", adminService.reject(doctorId, request == null ? null : request.getReason()));
    }

    @Operation(summary = "All users")
    @GetMapping("/users")
    public List<AdminUserItem> users() {
        return adminService.users();
    }

    @Operation(summary = "Retry blockchain anchoring now", description = "Runs the retry queue immediately.")
    @PostMapping("/anchor-queue/retry")
    public Map<String, Integer> retryAnchors() {
        return adminService.retryAnchors();
    }
}
