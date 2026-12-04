package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.PatientQueueItem;
import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.ReportSummary;
import com.Bit_Builder.x_ray.app.Dto.UpdateReportRequest;
import com.Bit_Builder.x_ray.app.Dto.UserProfileResponse;
import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.PatientRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.Repository.XRayReportRepository;
import com.Bit_Builder.x_ray.app.entity.Doctor;
import com.Bit_Builder.x_ray.app.entity.Patient;
import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.NotificationType;
import com.Bit_Builder.x_ray.app.enums.Status;
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
public class DoctorService {

    private static final Map<String, Integer> PRIORITY_RANK = Map.of("CRITICAL", 0, "HIGH", 1, "MEDIUM", 2, "LOW", 3);

    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private XRayReportRepository xRayReportRepository;
    @Autowired
    private ReportService reportService;
    @Autowired
    private BlockchainService blockchainService;
    @Autowired
    private NotificationService notificationService;

    // ---------------------------------------------------------------- patients

    /** Legacy list: my patients, most severe latest report first, patients without a report last. */
    public List<Patient> getAllMyPatients(String email) {
        Doctor doctor = approvedDoctor(email);
        List<Patient> patients = patientRepository.findByDoctorId(doctor.getId());
        patients.forEach(p -> userRepository.findById(p.getUserId()).ifPresent(u -> p.setFullName(u.getFullName())));
        return patients.stream().sorted(Comparator.comparingInt(p -> severityOrder(p.getId()))).toList();
    }

    private int severityOrder(String patientId) {
        return xRayReportRepository.findFirstByPatientIdOrderByUploadedAtDesc(patientId)
                .map(r -> r.getSeverity() == null ? 4 : switch (r.getSeverity()) {
                    case SEVERE -> 1;
                    case MODERATE -> 2;
                    case MILD -> 3;
                    case NORMAL -> 4;
                })
                .orElse(5);
    }

    /** Triage queue: each patient with their latest report, most urgent first. */
    public List<PatientQueueItem> queue(String email) {
        Doctor doctor = approvedDoctor(email);
        return patientRepository.findByDoctorId(doctor.getId()).stream()
                .map(p -> {
                    PatientQueueItem item = new PatientQueueItem();
                    item.setId(p.getId());
                    userRepository.findById(p.getUserId()).ifPresent(u -> item.setFullName(u.getFullName()));
                    item.setAge(p.getAge());
                    item.setGender(p.getGender() == null ? null : p.getGender().name());
                    item.setBloodGroup(p.getBloodGroup());
                    item.setReportCount(xRayReportRepository.countByPatientId(p.getId()));
                    xRayReportRepository.findFirstByPatientIdOrderByUploadedAtDesc(p.getId())
                            .ifPresent(r -> item.setReport(ReportSummary.from(r)));
                    return item;
                })
                .sorted(Comparator.<PatientQueueItem>comparingInt(DoctorService::rank)
                        .thenComparing(i -> i.getReport() == null || i.getReport().getTriageScore() == null
                                ? Double.NEGATIVE_INFINITY : i.getReport().getTriageScore(), Comparator.reverseOrder()))
                .toList();
    }

    static int rank(PatientQueueItem i) {
        if (i.getReport() == null) return 9;
        String p = i.getReport().getPriority() == null ? "" : i.getReport().getPriority().toUpperCase();
        return PRIORITY_RANK.getOrDefault(p, 5);
    }

    public UserProfileResponse getPatientById(String patientId, String email) {
        Patient patient = myPatient(patientId, email);
        User user = userRepository.findById(patient.getUserId())
                .orElseThrow(() -> new NotFoundException("user not found"));

        UserProfileResponse r = new UserProfileResponse();
        r.setId(patient.getId());
        r.setFullName(user.getFullName());
        r.setEmail(user.getEmail());
        r.setAge(patient.getAge());
        r.setGender(patient.getGender() == null ? null : patient.getGender().name());
        r.setBloodGroup(patient.getBloodGroup());
        r.setPhone(patient.getPhone());
        r.setRole(user.getRole().name());
        r.setReportCount(xRayReportRepository.countByPatientId(patient.getId()));
        return r;
    }

    // ---------------------------------------------------------------- reports

    private ReportResponse withPatient(XRayReport report) {
        ReportResponse response = reportService.toResponse(report);
        patientRepository.findById(report.getPatientId()).ifPresent(patient -> {
            userRepository.findById(patient.getUserId()).ifPresent(u -> response.setPatientName(u.getFullName()));
            response.setPatientAge(String.valueOf(patient.getAge()));
            response.setBloodGroup(patient.getBloodGroup());
        });
        return response;
    }

    /** Latest report of one of my patients. */
    public ReportResponse getPatientReport(String patientId, String email) {
        myPatient(patientId, email);
        return withPatient(reportService.latest(patientId));
    }

    public List<ReportSummary> getPatientReports(String patientId, String email) {
        myPatient(patientId, email);
        return reportService.summaries(patientId);
    }

    public ReportResponse getReport(String reportId, String email) {
        return withPatient(myReport(reportId, email));
    }

    public ImageStorageService.StoredImage getReportImage(String reportId, String email) {
        return reportService.image(myReport(reportId, email));
    }

    /** Doctor uploads an X-ray for a patient - follow-up scans create additional reports. */
    public XRayReport uploadXRayForPatient(String patientId, MultipartFile file, String email) throws IOException {
        Doctor doctor = approvedDoctor(email);
        myPatient(patientId, email);
        XRayReport report = reportService.createReport(file, patientId, doctor.getId(), "DOCTOR");
        notificationService.notifyPatient(patientId, NotificationType.REPORT_READY,
                "New X-ray report",
                "Your doctor uploaded a chest X-ray. The AI result is ready; your doctor will review and sign it.",
                "/patient/results?report=" + report.getId());
        return report;
    }

    /** Saves a draft assessment. Signed reports are locked. */
    public String addNotes(String reportId, UpdateReportRequest request, String email) {
        XRayReport report = myReport(reportId, email);
        if (report.isSigned()) {
            throw new IllegalStateException("This report is signed and locked - it can no longer be edited.");
        }
        if (request.getDoctorNotes() != null) report.setDoctorNotes(limit(request.getDoctorNotes(), 5000));
        if (request.getDiagnosis() != null) report.setDiagnosis(limit(request.getDiagnosis(), 2000));
        report.setStatus(Status.IN_REVIEW);
        report.setUpdatedAt(LocalDateTime.now());
        xRayReportRepository.save(report);
        return "Draft saved";
    }

    /**
     * "Sign and finalize": stores who signed and when, hashes diagnosis + notes + signature (chained to
     * the AI report hash), anchors that hash on chain and locks the report. In strict mode nothing is
     * saved if the anchor fails.
     */
    public ReportResponse signReport(String reportId, UpdateReportRequest request, String email) {
        Doctor doctor = approvedDoctor(email);
        XRayReport report = myReport(reportId, email);
        if (report.isSigned()) {
            throw new IllegalStateException("This report is already signed.");
        }
        if (request != null) {
            if (request.getDoctorNotes() != null) report.setDoctorNotes(limit(request.getDoctorNotes(), 5000));
            if (request.getDiagnosis() != null) report.setDiagnosis(limit(request.getDiagnosis(), 2000));
        }
        if (report.getDiagnosis() == null || report.getDiagnosis().isBlank()) {
            throw new IllegalArgumentException("Add a diagnosis before signing the report.");
        }
        if (report.getAiResult() == null || report.getAiResult().getReportHash() == null) {
            throw new IllegalStateException("This report has no AI hash to sign.");
        }
        User user = userRepository.findById(doctor.getUserId()).orElseThrow(() -> new NotFoundException("User not found"));
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
        report.setSignedByDoctorId(doctor.getId());
        report.setSignedByName(user.getFullName());
        report.setSignedByLicence(doctor.getLicenceNumber());
        report.setSignedAt(now);
        report.setSignedAtEpochMs(now.toInstant(ZoneOffset.UTC).toEpochMilli());
        report.setSignoffHash(blockchainService.computeSignoffHash(report));
        blockchainService.anchorSignoff(report);   // throws in strict mode -> nothing saved

        report.setStatus(Status.REVIEWED);
        report.setUpdatedAt(now);
        XRayReport saved = xRayReportRepository.save(report);

        notificationService.notifyPatient(report.getPatientId(), NotificationType.REPORT_SIGNED,
                "Your report is signed",
                "Dr. " + user.getFullName() + " reviewed your chest X-ray and signed the report.",
                "/patient/results?report=" + report.getId());
        return withPatient(saved);
    }

    public VerifyResponse verifyReport(String reportId, String email) {
        return blockchainService.verify(myReport(reportId, email));
    }

    // ---------------------------------------------------------------- helpers

    private static String limit(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }

    /** The logged-in doctor, whatever their verification state. */
    public Doctor currentDoctor(String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found!"));
        return doctorRepository.findByUserId(user.getId()).orElseThrow(() -> new NotFoundException("doctor not found!"));
    }

    /** Only doctors whose licence an admin approved may see or act on patients. */
    public Doctor approvedDoctor(String email) {
        Doctor doctor = currentDoctor(email);
        if (!doctor.isApproved()) {
            throw new AccessDeniedException(doctor.getVerificationStatus() == VerificationStatus.REJECTED
                    ? "Your licence verification was rejected. Contact the administrator."
                    : "Your medical licence is awaiting admin verification.");
        }
        return doctor;
    }

    private Patient myPatient(String patientId, String email) {
        Doctor doctor = approvedDoctor(email);
        Patient patient = patientRepository.findById(patientId).orElseThrow(() -> new NotFoundException("patient not found!"));
        if (!Objects.equals(patient.getDoctorId(), doctor.getId())) {
            throw new AccessDeniedException("This patient is not assigned to you");
        }
        return patient;
    }

    private XRayReport myReport(String reportId, String email) {
        Doctor doctor = approvedDoctor(email);
        XRayReport report = reportService.get(reportId);
        boolean mine = Objects.equals(report.getDoctorId(), doctor.getId())
                || patientRepository.findById(report.getPatientId())
                    .map(p -> Objects.equals(p.getDoctorId(), doctor.getId())).orElse(false);
        if (!mine) {
            throw new AccessDeniedException("This report does not belong to your patients");
        }
        return report;
    }
}
