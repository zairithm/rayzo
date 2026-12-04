package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.UpdateReportRequest;
import com.Bit_Builder.x_ray.app.Dto.UserProfileResponse;
import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.Services.DoctorService;
import com.Bit_Builder.x_ray.app.entity.Patient;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/doctor")
@Slf4j
@Tag(name = "Doctor", description = "Doctor APIs")
public class DoctorController {

    @Autowired
    private DoctorService doctorService;

    private static String email() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    private static HttpStatus statusFor(Exception e) {
        return e instanceof AccessDeniedException ? HttpStatus.FORBIDDEN : HttpStatus.BAD_REQUEST;
    }

    @Operation(summary = "Get My Patients Sorted", description = "Returns all patients sorted by severity. SEVERE cases appear first.")
    @GetMapping("/my-patients")
    public ResponseEntity<List<Patient>> getMyPatients() {
        try {
            return new ResponseEntity<>(doctorService.getAllMyPatients(email()), HttpStatus.OK);
        } catch (Exception e) {
            log.error("failed to fetch patients", e);
            return new ResponseEntity<>(HttpStatus.BAD_REQUEST);
        }
    }

    @Operation(summary = "Get One Patient", description = "Returns single patient profile by patient ID.")
    @GetMapping("/get-one-patient/{patientId}")
    public ResponseEntity<UserProfileResponse> getOnePatient(@PathVariable String patientId) {
        try {
            return new ResponseEntity<>(doctorService.getPatientById(patientId, email()), HttpStatus.OK);
        } catch (AccessDeniedException e) {
            return new ResponseEntity<>(HttpStatus.FORBIDDEN);
        } catch (Exception e) {
            log.error("can't fetch patient", e);
            return new ResponseEntity<>(HttpStatus.NOT_FOUND);
        }
    }

    @Operation(summary = "Get Patient Report", description = "Doctor views full report of a specific patient.")
    @GetMapping("/{patientId}/report")
    public ResponseEntity<ReportResponse> getPatientReport(@PathVariable String patientId) {
        try {
            return new ResponseEntity<>(doctorService.getPatientReport(patientId, email()), HttpStatus.OK);
        } catch (Exception e) {
            log.warn("failed to fetch report: {}", e.getMessage());
            return new ResponseEntity<>(statusFor(e));
        }
    }

    @Operation(summary = "Upload X-Ray for Patient", description = "Doctor uploads X-Ray for a specific patient.")
    @PostMapping(value = "/{patientId}/upload-patient-xray", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<String> uploadXray(@PathVariable String patientId,
                                             @RequestParam("file") MultipartFile file) {
        try {
            String response = doctorService.uploadXRayForPatient(patientId, file, email());
            return new ResponseEntity<>(response, HttpStatus.CREATED);
        } catch (Exception e) {
            log.error("failed to upload xray", e);
            return new ResponseEntity<>(e.getMessage(), statusFor(e));
        }
    }

    @Operation(summary = "Update Report", description = "Doctor adds notes, diagnosis and updates status.")
    @PutMapping("/update-report/{reportId}")
    public ResponseEntity<String> updateReport(@PathVariable String reportId,
                                               @RequestBody UpdateReportRequest request) {
        try {
            return new ResponseEntity<>(doctorService.addNotes(reportId, request, email()), HttpStatus.OK);
        } catch (Exception e) {
            log.error("can't change", e);
            return new ResponseEntity<>(e.getMessage(), statusFor(e));
        }
    }

    @Operation(summary = "Verify Report on Blockchain",
            description = "Recomputes the SHA-256 of the stored report and compares it with the hash anchored on Solana.")
    @GetMapping("/verify-report/{reportId}")
    public ResponseEntity<VerifyResponse> verifyReport(@PathVariable String reportId) {
        try {
            return new ResponseEntity<>(doctorService.verifyReport(reportId, email()), HttpStatus.OK);
        } catch (Exception e) {
            log.warn("verify failed: {}", e.getMessage());
            return new ResponseEntity<>(statusFor(e));
        }
    }
}
