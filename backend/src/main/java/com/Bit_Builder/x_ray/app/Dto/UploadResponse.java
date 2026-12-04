package com.Bit_Builder.x_ray.app.Dto;

import com.Bit_Builder.x_ray.app.enums.AnchorStatus;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class UploadResponse {
    private String message;
    private String reportId;
    private AnchorStatus anchorStatus;
}
