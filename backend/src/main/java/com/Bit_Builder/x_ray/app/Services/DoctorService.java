package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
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
import com.Bit_Builder.x_ray.app.enums.Status;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

@Service
public class DoctorService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    @Autowired
    private XRayReportRepository xRayReportRepository;

    @Autowired
    private AiService aiService;

    @Autowired
    private BlockchainService blockchainService;

    //get all my patients, most severe first, patients without a report last
    public List<Patient> getAllMyPatients(String email){
        Doctor doctor = currentDoctor(email);

        List<Patient> patients = patientRepository.findByDoctorId(doctor.getId());
        patients.forEach(p -> userRepository.findById(p.getUserId())
                .ifPresent(u -> p.setFullName(u.getFullName())));

        return patients.stream()
                .sorted(Comparator.comparingInt(p -> getSeverityOrder(p.getId())))
                .toList();
    }

    // helper — gives severity a number for sorting
    private int getSeverityOrder(String patientId) {
        return xRayReportRepository.findByPatientId(patientId)
                .map(report -> report.getSeverity() == null ? 4 : switch (report.getSeverity()) {
                    case SEVERE -> 1;
                    case MODERATE -> 2;
                    case MILD -> 3;
                    case NORMAL -> 4;
                })
                .orElse(5); // no report yet → show last
    }

    //get patient (only one of my own patients)
    public UserProfileResponse getPatientById(String patientId, String email){
        Patient patient = myPatient(patientId, email);
        User user = userRepository.findById(patient.getUserId())
                .orElseThrow(()-> new RuntimeException("user not found"));

        UserProfileResponse userProfileResponse = new UserProfileResponse();
        userProfileResponse.setFullName(user.getFullName());
        userProfileResponse.setEmail(user.getEmail());
        userProfileResponse.setAge(patient.getAge());
        userProfileResponse.setGender(patient.getGender() == null ? null : patient.getGender().name());
        userProfileResponse.setBloodGroup(patient.getBloodGroup());
        userProfileResponse.setPhone(patient.getPhone());
        userProfileResponse.setRole(user.getRole().name());

        return userProfileResponse;
    }

    //get patient report
    public ReportResponse getPatientReport(String patientId, String email) {
        Patient patient = myPatient(patientId, email);
        XRayReport report = xRayReportRepository.findByPatientId(patientId)
                .orElseThrow(() -> new RuntimeException("No report found"));
        User patientUser = userRepository.findById(patient.getUserId())
                .orElseThrow(() -> new RuntimeException("User not found"));

        ReportResponse response = ReportResponse.from(report);
        // doctor sees patient details
        response.setPatientName(patientUser.getFullName());
        response.setPatientAge(String.valueOf(patient.getAge()));
        response.setBloodGroup(patient.getBloodGroup());
        return response;
    }

    //upload patients x-ray
    public String uploadXRayForPatient(String patientId, MultipartFile file, String email) throws IOException {
        Doctor doctor = currentDoctor(email);
        myPatient(patientId, email);

        if (xRayReportRepository.findByPatientId(patientId).isPresent()) {
            throw new RuntimeException("Report already exists for this patient! Delete it first.");
        }

        XRayReport report = aiService.analyzeAndBuildReport(file, patientId, doctor.getId());
        xRayReportRepository.save(report);

        return "X-Ray uploaded and analyzed successfully!";
    }

    public String addNotes(String reportId, UpdateReportRequest request, String email) {
        XRayReport report = myReport(reportId, email);

        if (request.getDoctorNotes() != null) {
            report.setDoctorNotes(request.getDoctorNotes());
        }
        if (request.getDiagnosis() != null) {
            report.setDiagnosis(request.getDiagnosis());
        }
        // update status if provided otherwise auto set REVIEWED
        report.setStatus(request.getStatus() != null ? request.getStatus() : Status.REVIEWED);

        xRayReportRepository.save(report);
        return "Report updated successfully!";
    }

    public VerifyResponse verifyReport(String reportId, String email) {
        return blockchainService.verify(myReport(reportId, email));
    }

    // ---------------------------------------------------------------- helpers

    private Doctor currentDoctor(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(()-> new RuntimeException("User not found!"));
        return doctorRepository.findByUserId(user.getId())
                .orElseThrow(()-> new RuntimeException("doctor not found!"));
    }

    private Patient myPatient(String patientId, String email) {
        Doctor doctor = currentDoctor(email);
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(()-> new RuntimeException("patient not found!"));
        if (!Objects.equals(patient.getDoctorId(), doctor.getId())) {
            throw new AccessDeniedException("This patient is not assigned to you");
        }
        return patient;
    }

    private XRayReport myReport(String reportId, String email) {
        Doctor doctor = currentDoctor(email);
        XRayReport report = xRayReportRepository.findById(reportId)
                .orElseThrow(() -> new RuntimeException("Report not found"));
        boolean mine = Objects.equals(report.getDoctorId(), doctor.getId())
                || patientRepository.findById(report.getPatientId())
                    .map(p -> Objects.equals(p.getDoctorId(), doctor.getId())).orElse(false);
        if (!mine) {
            throw new AccessDeniedException("This report does not belong to your patients");
        }
        return report;
    }
}
