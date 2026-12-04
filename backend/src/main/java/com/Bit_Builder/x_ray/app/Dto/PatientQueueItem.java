package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** One row of the doctor's triage queue: the patient plus their latest report. */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class PatientQueueItem {
    private String id;
    private String fullName;
    private int age;
    private String gender;
    private String bloodGroup;
    private long reportCount;
    private ReportSummary report;   // latest report, null if none yet
}
