package com.Bit_Builder.x_ray.app.enums;

public enum NotificationType {
    NEW_XRAY,          // doctor: a patient uploaded an X-ray
    NEW_PATIENT,       // doctor: a patient chose you
    REPORT_READY,      // patient: AI report generated (doctor uploaded for you)
    REPORT_SIGNED,     // patient: doctor signed the report
    DOCTOR_APPROVED,   // doctor: licence approved
    DOCTOR_REJECTED,   // doctor: licence rejected
    DOCTOR_PENDING,    // admin: a new doctor waits for verification
    ANCHOR_CONFIRMED   // report hash reached the chain after a retry
}
