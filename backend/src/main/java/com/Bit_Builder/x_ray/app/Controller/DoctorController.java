package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.PatientQueueItem;
import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.ReportSummary;
import com.Bit_Builder.x_ray.app.Dto.UpdateReportRequest;
import com.Bit_Builder.x_ray.app.Dto.UploadResponse;
import com.Bit_Builder.x_ray.app.Dto.UserProfileResponse;
import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.Services.DoctorService;
import com.Bit_Builder.x_ray.app.entity.Patient;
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
@RequestMapping("/doctor")
@Tag(name = "Doctor", description = "Doctor APIs (only for doctors whose licence an admin verified)")
public class DoctorController {

    @Autowired
    private DoctorService doctorService;
    @Autowired
    private RateLimits rateLimits;

    @Operation(summary = "Get My Patients Sorted", description = "Patients sorted by the severity of their latest report.")
    @GetMapping("/my-patients")
    public List<Patient> getMyPatients() {
        return doctorService.getAllMyPatients(email());
    }

    @Operation(summary = "Triage Queue", description = "My patients with their latest report summary, most urgent first.")
    @GetMapping("/queue")
    public List<PatientQueueItem> queue() {
        return doctorService.queue(email());
    }

    @Operation(summary = "Get One Patient", description = "Returns single patient profile by patient ID.")
    @GetMapping("/get-one-patient/{patientId}")
    public UserProfileResponse getOnePatient(@PathVariable String patientId) {
        return doctorService.getPatientById(patientId, email());
    }

    @Operation(summary = "Get Patient's Latest Report")
    @GetMapping("/{patientId}/report")
    public ReportResponse getPatientReport(@PathVariable String patientId) {
        return doctorService.getPatientReport(patientId, email());
    }

    @Operation(summary = "Patient Report History", description = "All reports of the patient, newest first (no images).")
    @GetMapping("/{patientId}/reports")
    public List<ReportSummary> getPatientReports(@PathVariable String patientId) {
        return doctorService.getPatientReports(patientId, email());
    }

    @Operation(summary = "Get Report By Id")
    @GetMapping("/report/{reportId}")
    public ReportResponse getReport(@PathVariable String reportId) {
        return doctorService.getReport(reportId, email());
    }

    @Operation(summary = "Original X-ray image of a report")
    @GetMapping("/report/{reportId}/image")
    public ResponseEntity<byte[]> image(@PathVariable String reportId) {
        return Web.image(doctorService.getReportImage(reportId, email()));
    }

    @Operation(summary = "Upload X-Ray for Patient", description = "Doctor uploads an X-ray for a patient. Follow-up scans create new reports.")
    @PostMapping(value = "/{patientId}/upload-patient-xray", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UploadResponse> uploadXray(@PathVariable String patientId,
                                                     @RequestParam("file") MultipartFile file) throws IOException {
        rateLimits.upload(email());
        XRayReport r = doctorService.uploadXRayForPatient(patientId, file, email());
        return new ResponseEntity<>(new UploadResponse("X-Ray uploaded and analyzed successfully!", r.getId(), r.getAnchorStatus()), HttpStatus.CREATED);
    }

    @Operation(summary = "Save Draft Assessment", description = "Saves diagnosis and notes (status IN_REVIEW). Not allowed after signing.")
    @PutMapping("/update-report/{reportId}")
    public Map<String, String> updateReport(@PathVariable String reportId, @RequestBody UpdateReportRequest request) {
        return Map.of("message", doctorService.addNotes(reportId, request, email()));
    }

    @Operation(summary = "Sign and Finalize Report",
            description = "Signs the report as the logged-in doctor, anchors the sign-off hash on Solana and locks the report (status REVIEWED).")
    @PostMapping("/report/{reportId}/sign")
    public ReportResponse sign(@PathVariable String reportId, @RequestBody(required = false) UpdateReportRequest request) {
        return doctorService.signReport(reportId, request, email());
    }

    @Operation(summary = "Verify Report on Blockchain",
            description = "Recomputes the SHA-256 of the stored report and sign-off and compares them with the hashes anchored on Solana.")
    @GetMapping("/verify-report/{reportId}")
    public VerifyResponse verifyReport(@PathVariable String reportId) {
        return doctorService.verifyReport(reportId, email());
    }
}
