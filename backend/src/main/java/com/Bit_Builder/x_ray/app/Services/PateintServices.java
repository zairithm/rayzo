package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.ReportSummary;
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
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Objects;

@Service
public class PateintServices {
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private XRayReportRepository xRayReportRepository;
    @Autowired
    private ReportService reportService;
    @Autowired
    private BlockchainService blockchainService;
    @Autowired
    private NotificationService notificationService;

    /** Doctors a patient can choose: only those whose licence an admin approved. */
    public List<Doctor> getAllDoctors() {
        List<Doctor> doctors = doctorRepository.findByVerificationStatus(VerificationStatus.APPROVED);
        doctors.forEach(d -> userRepository.findById(d.getUserId()).ifPresent(u -> d.setFullName(u.getFullName())));
        return doctors;
    }

    public String addDoctor(String doctorId, String email) {
        Patient patient = currentPatient(email);
        if (patient.getDoctorId() != null) {
            throw new IllegalStateException("You already have a doctor. Remove them first to choose another.");
        }
        Doctor doctor = doctorRepository.findById(doctorId).orElseThrow(() -> new NotFoundException("Doctor not found"));
        if (!doctor.isApproved()) {
            throw new IllegalStateException("This doctor has not been verified yet.");
        }

        patient.setDoctorId(doctorId);
        patientRepository.save(patient);

        // reports uploaded before choosing a doctor become visible to the new doctor
        List<XRayReport> orphan = xRayReportRepository.findByPatientIdAndDoctorIdIsNull(patient.getId());
        orphan.forEach(r -> r.setDoctorId(doctorId));
        xRayReportRepository.saveAll(orphan);

        String name = userRepository.findById(patient.getUserId()).map(User::getFullName).orElse("A patient");
        notificationService.notifyDoctor(doctorId, NotificationType.NEW_PATIENT,
                "New patient", name + " chose you as their doctor.", "/doctor/report/" + patient.getId());
        return "Doctor assigned successfully";
    }

    public String removeDoctor(String email) {
        Patient patient = currentPatient(email);
        if (patient.getDoctorId() == null) {
            throw new IllegalStateException("You don't have any doctor");
        }
        patient.setDoctorId(null);
        patientRepository.save(patient);
        return "Your doctor is removed, select a new one!";
    }

    /** Patient uploads an X-ray. Follow-up scans create a new report each time (history). */
    public XRayReport uploadXray(MultipartFile file, String email) throws IOException {
        Patient patient = currentPatient(email);
        XRayReport report = reportService.createReport(file, patient.getId(), patient.getDoctorId(), "PATIENT");
        if (patient.getDoctorId() != null) {
            String name = userRepository.findById(patient.getUserId()).map(User::getFullName).orElse("A patient");
            String priority = report.getAiResult().getPriority();
            notificationService.notifyDoctor(patient.getDoctorId(), NotificationType.NEW_XRAY,
                    "New X-ray" + (priority == null ? "" : " - priority " + priority),
                    name + " uploaded a chest X-ray. The AI result is ready for your review.",
                    "/doctor/report/" + patient.getId() + "?report=" + report.getId());
        }
        return report;
    }

    public ReportResponse getMyReport(String email) {
        Patient patient = currentPatient(email);
        return reportService.toResponse(reportService.latest(patient.getId()));
    }

    public List<ReportSummary> getMyReports(String email) {
        return reportService.summaries(currentPatient(email).getId());
    }

    public ReportResponse getMyReport(String reportId, String email) {
        return reportService.toResponse(myReport(reportId, email));
    }

    public ImageStorageService.StoredImage getMyReportImage(String reportId, String email) {
        return reportService.image(myReport(reportId, email));
    }

    public VerifyResponse verifyMyReport(String email) {
        Patient patient = currentPatient(email);
        return blockchainService.verify(reportService.latest(patient.getId()));
    }

    public VerifyResponse verifyMyReport(String reportId, String email) {
        return blockchainService.verify(myReport(reportId, email));
    }

    private XRayReport myReport(String reportId, String email) {
        Patient patient = currentPatient(email);
        XRayReport report = reportService.get(reportId);
        if (!Objects.equals(report.getPatientId(), patient.getId())) {
            throw new AccessDeniedException("This is not your report");
        }
        return report;
    }

    private Patient currentPatient(String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("user not found!"));
        return patientRepository.findByUserId(user.getId()).orElseThrow(() -> new NotFoundException("patient not found!"));
    }
}
