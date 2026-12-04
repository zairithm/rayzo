package com.Bit_Builder.x_ray.app.Repository;

import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
import com.Bit_Builder.x_ray.app.enums.Status;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface XRayReportRepository extends MongoRepository<XRayReport, String> {
    // a patient can have many reports (follow-up X-rays); newest first
    List<XRayReport> findByPatientIdOrderByUploadedAtDesc(String patientId);
    Optional<XRayReport> findFirstByPatientIdOrderByUploadedAtDesc(String patientId);
    long countByPatientId(String patientId);
    List<XRayReport> findByDoctorId(String doctorId);
    List<XRayReport> findByPatientIdAndDoctorIdIsNull(String patientId);

    // retry queue
    List<XRayReport> findByAnchorStatus(AnchorStatus status);
    List<XRayReport> findBySignoffAnchorStatus(AnchorStatus status);
    long countByAnchorStatus(AnchorStatus status);
    long countBySignoffAnchorStatus(AnchorStatus status);
    long countByStatus(Status status);
}
