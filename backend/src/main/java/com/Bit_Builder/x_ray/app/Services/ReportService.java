package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.ReportSummary;
import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.Repository.XRayReportRepository;
import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.Severity;
import com.Bit_Builder.x_ray.app.enums.Status;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** Report pipeline shared by patient and doctor uploads, plus read helpers. */
@Service
@Slf4j
public class ReportService {

    @Autowired
    private AiService aiService;
    @Autowired
    private BlockchainService blockchainService;
    @Autowired
    private ImageStorageService imageStorage;
    @Autowired
    private XRayReportRepository reportRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private UserRepository userRepository;

    /**
     * validate -> AI analysis -> severity -> SHA-256 (AI fields + original image) -> Solana anchor
     * -> store original image (GridFS) -> save. In strict mode nothing is stored if anchoring fails.
     */
    public XRayReport createReport(MultipartFile file, String patientId, String doctorId, String uploadedBy) throws IOException {
        AiService.CheckedImage image = aiService.validateImage(file);
        AiResult aiResult = aiService.analyzeXray(image);

        XRayReport report = new XRayReport();
        report.setId(new ObjectId().toHexString()); // id is part of the hash, so assign it up-front
        report.setPatientId(patientId);
        report.setDoctorId(doctorId);
        report.setUploadedBy(uploadedBy);
        report.setAiResult(aiResult);
        report.setSeverity(Severity.valueOf(aiService.determineSeverity(aiResult.getPriority())));
        report.setStatus(Status.ANALYZED);
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
        report.setUploadedAt(now);
        report.setUpdatedAt(now);
        report.setImageContentType(image.contentType());
        report.setImageWidth(image.width());
        report.setImageHeight(image.height());
        report.setImageSha256(BlockchainService.sha256(image.bytes()));
        report.setHashVersion(BlockchainService.CURRENT_HASH_VERSION);

        aiResult.setReportHash(blockchainService.computeReportHash(report));
        blockchainService.anchor(report);   // throws in strict mode -> nothing stored

        String fileId = imageStorage.store(image.bytes(), image.contentType(), report.getId());
        report.setImageFileId(fileId);
        report.setImageUrl("/reports/" + report.getId() + "/image");
        try {
            return reportRepository.save(report);
        } catch (RuntimeException e) {
            imageStorage.delete(fileId);
            throw e;
        }
    }

    public XRayReport get(String reportId) {
        return reportRepository.findById(reportId).orElseThrow(() -> new NotFoundException("Report not found"));
    }

    public XRayReport latest(String patientId) {
        return reportRepository.findFirstByPatientIdOrderByUploadedAtDesc(patientId)
                .orElseThrow(() -> new NotFoundException("No report found"));
    }

    public List<ReportSummary> summaries(String patientId) {
        return reportRepository.findByPatientIdOrderByUploadedAtDesc(patientId).stream()
                .map(ReportSummary::from)
                .toList();
    }

    public ImageStorageService.StoredImage image(XRayReport report) {
        return imageStorage.load(report.getImageFileId())
                .orElseThrow(() -> new NotFoundException("The original X-ray is not stored for this report"));
    }

    /** Response with the doctor's display name filled in. */
    public ReportResponse toResponse(XRayReport report) {
        ReportResponse response = ReportResponse.from(report);
        if (report.getDoctorId() != null) {
            doctorRepository.findById(report.getDoctorId()).ifPresent(doctor ->
                    userRepository.findById(doctor.getUserId()).ifPresent(u ->
                            response.setDoctorName(u.getFullName())));
        }
        return response;
    }
}
