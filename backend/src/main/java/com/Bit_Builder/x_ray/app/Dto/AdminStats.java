package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class AdminStats {
    private long patients;
    private long doctorsApproved;
    private long doctorsPending;
    private long doctorsRejected;
    private long reports;
    private long reportsSigned;
    private long reportsAwaitingReview;
    private long anchored;
    private long anchorPending;
    private long anchorFailed;
    private long signoffAnchorPending;
    private Map<String, Long> reportsByPriority;
    private Map<String, Long> reportsByDay;     // last 14 days, yyyy-MM-dd -> count
}
