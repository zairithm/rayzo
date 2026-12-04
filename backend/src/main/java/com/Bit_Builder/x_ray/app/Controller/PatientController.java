package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.ReportSummary;
import com.Bit_Builder.x_ray.app.Dto.UploadResponse;
import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.Services.PateintServices;
import com.Bit_Builder.x_ray.app.entity.Doctor;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.security.RateLimits;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import static com.Bit_Builder.x_ray.app.Controller.Web.email;

@RestController
@RequestMapping("/patient")
@Tag(name = "Patient", description = "Patient APIs")
public class PatientController {

    @Autowired
    private PateintServices pateintServices;
    @Autowired
    private RateLimits rateLimits;

    @GetMapping("/get-all-doctor")
    @Operation(summary = "Get All Doctors", description = "Doctors whose licence an admin verified. Patient can choose from this list.")
    public List<Doctor> getAllDoctors() {
        return pateintServices.getAllDoctors();
    }

    @PostMapping("/select-doctor/{doctorId}")
    @Operation(summary = "Select Doctor", description = "Patient selects a verified doctor. Only allowed if patient has no doctor assigned yet.")
    public Map<String, String> selectDoctor(@PathVariable String doctorId) {
        return Map.of("message", pateintServices.addDoctor(doctorId, email()));
    }

    @DeleteMapping("/remove-doctor")
    @Operation(summary = "Remove Doctor", description = "Patient removes their currently assigned doctor.")
    public Map<String, String> removeDoctor() {
        return Map.of("message", pateintServices.removeDoctor(email()));
    }

    @Operation(summary = "Upload X-Ray", description = "Patient uploads a chest X-ray for AI analysis. Every upload creates a new report (history).")
    @PostMapping(value = "/upload-xray", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UploadResponse> uploadXray(@RequestParam("file") MultipartFile file) throws IOException {
        rateLimits.upload(email());
        XRayReport r = pateintServices.uploadXray(file, email());
        return new ResponseEntity<>(new UploadResponse("X-Ray uploaded and analyzed by Rayzo!", r.getId(), r.getAnchorStatus()), HttpStatus.CREATED);
    }

    @Operation(summary = "Get My Latest Report", description = "Patient views their most recent X-ray report.")
    @GetMapping("/my-report")
    public ReportResponse getMyReport() {
        return pateintServices.getMyReport(email());
    }

    @Operation(summary = "My Report History", description = "All of the patient's reports, newest first (no images).")
    @GetMapping("/my-reports")
    public List<ReportSummary> getMyReports() {
        return pateintServices.getMyReports(email());
    }

    @Operation(summary = "Get One Of My Reports")
    @GetMapping("/report/{reportId}")
    public ReportResponse getReport(@PathVariable String reportId) {
        return pateintServices.getMyReport(reportId, email());
    }

    @Operation(summary = "Original X-ray image of one of my reports")
    @GetMapping("/report/{reportId}/image")
    public ResponseEntity<byte[]> image(@PathVariable String reportId) {
        return Web.image(pateintServices.getMyReportImage(reportId, email()));
    }

    @Operation(summary = "Verify My Latest Report on Blockchain")
    @GetMapping("/verify-report")
    public VerifyResponse verifyMyReport() {
        return pateintServices.verifyMyReport(email());
    }

    @Operation(summary = "Verify One Of My Reports on Blockchain",
            description = "Recomputes the SHA-256 of the report (and the doctor's sign-off) and compares them with the hashes anchored on Solana.")
    @GetMapping("/verify-report/{reportId}")
    public VerifyResponse verifyReport(@PathVariable String reportId) {
        return pateintServices.verifyMyReport(reportId, email());
    }
}
