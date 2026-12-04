package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.AdminDoctorItem;
import com.Bit_Builder.x_ray.app.Dto.AdminStats;
import com.Bit_Builder.x_ray.app.Dto.AdminUserItem;
import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.PatientRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.Repository.XRayReportRepository;
import com.Bit_Builder.x_ray.app.entity.Doctor;
import com.Bit_Builder.x_ray.app.entity.Patient;
import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
import com.Bit_Builder.x_ray.app.enums.NotificationType;
import com.Bit_Builder.x_ray.app.enums.Role;
import com.Bit_Builder.x_ray.app.enums.Status;
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AdminService {

    @Autowired
    private UserRepository userRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private XRayReportRepository reportRepository;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private AnchorRetryJob anchorRetryJob;

    private static VerificationStatus statusOf(Doctor d) {
        return d.getVerificationStatus() == null ? VerificationStatus.PENDING : d.getVerificationStatus();
    }

    public AdminStats stats() {
        List<Doctor> doctors = doctorRepository.findAll();
        List<XRayReport> reports = reportRepository.findAll();
        AdminStats s = new AdminStats();
        s.setPatients(patientRepository.count());
        s.setDoctorsApproved(doctors.stream().filter(d -> statusOf(d) == VerificationStatus.APPROVED).count());
        s.setDoctorsPending(doctors.stream().filter(d -> statusOf(d) == VerificationStatus.PENDING).count());
        s.setDoctorsRejected(doctors.stream().filter(d -> statusOf(d) == VerificationStatus.REJECTED).count());
        s.setReports(reports.size());
        s.setReportsSigned(reports.stream().filter(XRayReport::isSigned).count());
        s.setReportsAwaitingReview(reports.stream().filter(r -> !r.isSigned() && r.getStatus() != Status.REVIEWED).count());
        s.setAnchored(reports.stream().filter(r -> r.getAnchorStatus() == AnchorStatus.ANCHORED
                || (r.getAnchorStatus() == null && r.getTransactionHash() != null)).count());
        s.setAnchorPending(reports.stream().filter(r -> r.getAnchorStatus() == AnchorStatus.PENDING).count());
        s.setAnchorFailed(reports.stream().filter(r -> r.getAnchorStatus() == AnchorStatus.FAILED
                || r.getSignoffAnchorStatus() == AnchorStatus.FAILED).count());
        s.setSignoffAnchorPending(reports.stream().filter(r -> r.getSignoffAnchorStatus() == AnchorStatus.PENDING).count());

        Map<String, Long> byPriority = new LinkedHashMap<>();
        for (String p : List.of("CRITICAL", "HIGH", "MEDIUM", "LOW")) byPriority.put(p, 0L);
        reports.forEach(r -> {
            String p = r.getAiResult() == null || r.getAiResult().getPriority() == null ? "UNKNOWN" : r.getAiResult().getPriority().toUpperCase();
            byPriority.merge(p, 1L, Long::sum);
        });
        s.setReportsByPriority(byPriority);

        Map<String, Long> byDay = new LinkedHashMap<>();
        LocalDate today = LocalDate.now();
        for (int i = 13; i >= 0; i--) byDay.put(today.minusDays(i).toString(), 0L);
        reports.forEach(r -> {
            if (r.getUploadedAt() != null) byDay.computeIfPresent(r.getUploadedAt().toLocalDate().toString(), (k, v) -> v + 1);
        });
        s.setReportsByDay(byDay);
        return s;
    }

    /** Doctors filtered by status (null = all), pending first. */
    public List<AdminDoctorItem> doctors(VerificationStatus filter) {
        Map<String, Long> patientCounts = patientRepository.findAll().stream()
                .filter(p -> p.getDoctorId() != null)
                .collect(Collectors.groupingBy(Patient::getDoctorId, Collectors.counting()));
        return doctorRepository.findAll().stream()
                .filter(d -> filter == null || statusOf(d) == filter)
                .map(d -> {
                    AdminDoctorItem i = new AdminDoctorItem();
                    i.setId(d.getId());
                    userRepository.findById(d.getUserId()).ifPresent(u -> {
                        i.setFullName(u.getFullName());
                        i.setEmail(u.getEmail());
                        i.setRegisteredAt(u.getCreatedAt());
                    });
                    i.setLicenceNumber(d.getLicenceNumber());
                    i.setSpecialization(d.getSpecialization());
                    i.setHospitalName(d.getHospitalName());
                    i.setExperience(d.getExperience());
                    i.setPhone(d.getPhone());
                    i.setVerificationStatus(statusOf(d));
                    i.setRejectionReason(d.getRejectionReason());
                    i.setVerifiedAt(d.getVerifiedAt());
                    i.setPatientCount(patientCounts.getOrDefault(d.getId(), 0L));
                    return i;
                })
                .sorted(Comparator.comparing((AdminDoctorItem i) -> i.getVerificationStatus().ordinal())
                        .thenComparing(AdminDoctorItem::getRegisteredAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    public String approve(String doctorId) {
        Doctor d = doctorRepository.findById(doctorId).orElseThrow(() -> new NotFoundException("Doctor not found"));
        d.setVerificationStatus(VerificationStatus.APPROVED);
        d.setRejectionReason(null);
        d.setVerifiedAt(LocalDateTime.now());
        doctorRepository.save(d);
        notificationService.notifyUser(d.getUserId(), NotificationType.DOCTOR_APPROVED, "Licence verified",
                "Your medical licence was verified. Patients can now choose you as their doctor.", "/doctor/dashboard");
        return "Doctor approved";
    }

    public String reject(String doctorId, String reason) {
        Doctor d = doctorRepository.findById(doctorId).orElseThrow(() -> new NotFoundException("Doctor not found"));
        String why = reason == null || reason.isBlank() ? "The licence details could not be verified." : reason.trim();
        d.setVerificationStatus(VerificationStatus.REJECTED);
        d.setRejectionReason(why.length() > 500 ? why.substring(0, 500) : why);
        d.setVerifiedAt(LocalDateTime.now());
        doctorRepository.save(d);
        // patients of a rejected doctor must choose another one
        List<Patient> patients = patientRepository.findByDoctorId(d.getId());
        patients.forEach(p -> p.setDoctorId(null));
        patientRepository.saveAll(patients);
        notificationService.notifyUser(d.getUserId(), NotificationType.DOCTOR_REJECTED, "Licence not verified",
                "Your licence verification was rejected: " + d.getRejectionReason(), "/doctor/dashboard");
        return "Doctor rejected";
    }

    public List<AdminUserItem> users() {
        Map<String, Doctor> doctorsByUser = doctorRepository.findAll().stream()
                .collect(Collectors.toMap(Doctor::getUserId, Function.identity(), (a, b) -> a));
        Map<String, Patient> patientsByUser = patientRepository.findAll().stream()
                .collect(Collectors.toMap(Patient::getUserId, Function.identity(), (a, b) -> a));
        Map<String, Long> reportCounts = reportRepository.findAll().stream()
                .collect(Collectors.groupingBy(XRayReport::getPatientId, Collectors.counting()));
        List<AdminUserItem> out = new ArrayList<>();
        for (User u : userRepository.findAll()) {
            AdminUserItem i = new AdminUserItem();
            i.setId(u.getId());
            i.setFullName(u.getFullName());
            i.setEmail(u.getEmail());
            i.setRole(u.getRole() == null ? null : u.getRole().name());
            i.setCreatedAt(u.getCreatedAt());
            i.setEmailVerified(u.emailIsVerified());
            if (u.getRole() == Role.DOCTOR && doctorsByUser.containsKey(u.getId())) {
                i.setVerificationStatus(statusOf(doctorsByUser.get(u.getId())).name());
            }
            if (u.getRole() == Role.PATIENT && patientsByUser.containsKey(u.getId())) {
                i.setReportCount(reportCounts.getOrDefault(patientsByUser.get(u.getId()).getId(), 0L));
            }
            out.add(i);
        }
        out.sort(Comparator.comparing(AdminUserItem::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return out;
    }

    public Map<String, Integer> retryAnchors() {
        return anchorRetryJob.runOnce();
    }
}
