package com.Bit_Builder.x_ray.app.Repository;

import com.Bit_Builder.x_ray.app.entity.Doctor;
import com.Bit_Builder.x_ray.app.enums.VerificationStatus;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface DoctorRepository extends MongoRepository<Doctor, String> {
    Optional<Doctor> findByUserId(String userId);
    List<Doctor> findByVerificationStatus(VerificationStatus status);
    List<Doctor> findByVerificationStatusIsNull();
    long countByVerificationStatus(VerificationStatus status);
    boolean existsByLicenceNumberIgnoreCase(String licenceNumber);
}
