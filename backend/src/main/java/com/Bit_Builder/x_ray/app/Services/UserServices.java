package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Dto.UserProfileResponse;
import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.PatientRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.Repository.XRayReportRepository;
import com.Bit_Builder.x_ray.app.entity.Doctor;
import com.Bit_Builder.x_ray.app.entity.Patient;
import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.enums.Role;
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class UserServices {
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private XRayReportRepository reportRepository;

    public UserProfileResponse getMyProfile(String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found!"));

        UserProfileResponse profile = new UserProfileResponse();
        profile.setFullName(user.getFullName());
        profile.setEmail(user.getEmail());
        profile.setRole(user.getRole().name());

        if (user.getRole() == Role.PATIENT) {
            Patient patient = patientRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new NotFoundException("Patient not found!"));
            profile.setId(patient.getId());
            profile.setAge(patient.getAge());
            profile.setGender(patient.getGender() == null ? null : patient.getGender().name());
            profile.setPhone(patient.getPhone());
            profile.setBloodGroup(patient.getBloodGroup());
            profile.setDoctorId(patient.getDoctorId());
            profile.setReportCount(reportRepository.countByPatientId(patient.getId()));
            if (patient.getDoctorId() != null) {
                doctorRepository.findById(patient.getDoctorId()).ifPresent(d ->
                        userRepository.findById(d.getUserId()).ifPresent(u -> profile.setDoctorName(u.getFullName())));
            }
        } else if (user.getRole() == Role.DOCTOR) {
            Doctor doctor = doctorRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new NotFoundException("Doctor not found!"));
            profile.setId(doctor.getId());
            profile.setHospitalName(doctor.getHospitalName());
            profile.setLicenceNumber(doctor.getLicenceNumber());
            profile.setExperience(doctor.getExperience());
            profile.setSpecialization(doctor.getSpecialization());
            profile.setPhone(doctor.getPhone());
            VerificationStatus vs = doctor.getVerificationStatus() == null ? VerificationStatus.PENDING : doctor.getVerificationStatus();
            profile.setVerificationStatus(vs.name());
            profile.setRejectionReason(doctor.getRejectionReason());
        }
        return profile;
    }
}
