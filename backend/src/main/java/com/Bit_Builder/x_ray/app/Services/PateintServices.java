package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.ReportResponse;
import com.Bit_Builder.x_ray.app.Dto.VerifyResponse;
import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.PatientRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.Repository.XRayReportRepository;
import com.Bit_Builder.x_ray.app.entity.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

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
    private AiService aiService;

    @Autowired
    private BlockchainService blockchainService;

    //getting all doctors for patient (with their display name)
    public List<Doctor> getAllDoctors(){
        List<Doctor> doctors = doctorRepository.findAll();
        doctors.forEach(d -> userRepository.findById(d.getUserId())
                .ifPresent(u -> d.setFullName(u.getFullName())));
        return doctors;
    }

    //adding doctor
    @Transactional
    public String addDoctor(String doctorId, String email){
        Patient patient = currentPatient(email);

        if (patient.getDoctorId() != null){
            throw new RuntimeException("You already have doctor");
        }

        doctorRepository.findById(doctorId)
                .orElseThrow(()-> new RuntimeException("Doctor not foud"));

        //assign doctor
        patient.setDoctorId(doctorId);
        patientRepository.save(patient);

        // a report uploaded before choosing a doctor becomes visible to the new doctor
        xRayReportRepository.findByPatientId(patient.getId()).ifPresent(r -> {
            r.setDoctorId(doctorId);
            xRayReportRepository.save(r);
        });

        return "Doctor assigned successfully";
    }

    //removing doctor
    @Transactional
    public String removeDoctor(String email){
        Patient patient = currentPatient(email);

        if (patient.getDoctorId() == null){
            throw new RuntimeException("You don't have any doctor");
        }

        patient.setDoctorId(null);
        patientRepository.save(patient);

        return "Your doctor is removed select new one!";
    }

    //patient uploads his x-ray
    public String uploadXray(MultipartFile file, String email) throws IOException {
        Patient patient = currentPatient(email);

        if(xRayReportRepository.findByPatientId(patient.getId()).isPresent()){
            throw new RuntimeException("Already have report");
        }

        XRayReport report = aiService.analyzeAndBuildReport(file, patient.getId(), patient.getDoctorId());
        xRayReportRepository.save(report);

        return "X-Ray uploaded and analyzed by Rayzo!";
    }

    //patient gets his report
    public ReportResponse getMyReport(String email){
        Patient patient = currentPatient(email);

        XRayReport report = xRayReportRepository.findByPatientId(patient.getId())
                .orElseThrow(() -> new RuntimeException("No report found"));

        ReportResponse response = ReportResponse.from(report);

        // get doctor name if assigned
        if (report.getDoctorId() != null) {
            doctorRepository.findById(report.getDoctorId()).ifPresent(doctor ->
                    userRepository.findById(doctor.getUserId()).ifPresent(u ->
                            response.setDoctorName(u.getFullName())));
        }

        return response;
    }

    //patient verifies his own report against the blockchain
    public VerifyResponse verifyMyReport(String email){
        Patient patient = currentPatient(email);
        XRayReport report = xRayReportRepository.findByPatientId(patient.getId())
                .orElseThrow(() -> new RuntimeException("No report found"));
        return blockchainService.verify(report);
    }

    private Patient currentPatient(String email){
        User user = userRepository.findByEmail(email)
                .orElseThrow(()-> new RuntimeException("user not found!"));
        return patientRepository.findByUserId(user.getId())
                .orElseThrow(()-> new RuntimeException("patient not found!"));
    }
}
