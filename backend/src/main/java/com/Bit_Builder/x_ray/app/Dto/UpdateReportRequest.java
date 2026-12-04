package com.Bit_Builder.x_ray.app.Dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Draft assessment. Status is derived on the server (IN_REVIEW); signing is a separate call. */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class UpdateReportRequest {
    private String doctorNotes;
    private String diagnosis;
}
