package com.Bit_Builder.x_ray.app.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

/**
 * Output of the FastAPI inference service (/predict), embedded in xray_report.
 * Accepts the service's snake_case JSON and is served to the frontend in camelCase.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class AiResult {

    private Map<String, Double> probabilities;        // {"Pneumonia": 0.82, ...}

    @JsonAlias("max_probability")
    private double maxConfidence;                     // highest single class probability

    @JsonAlias("confidence_score")
    private Double confidenceScore;                   // 0.7*max + 0.3*margin

    @JsonAlias("confidence_level")
    private String confidenceLevel;                   // Low | Moderate | High | Very High

    @JsonAlias("triage_score")
    private Double triageScore;                       // weighted urgency score

    private String priority;                          // LOW | MEDIUM | HIGH

    @JsonAlias("clinician_note")
    private String clinicianNote;                     // LLM-generated note

    @JsonAlias("visual_analysis")
    private VisualAnalysis visualAnalysis;            // base64 overlays

    private List<String> detectedDiseases;            // classes above 0.5 (excluding No Finding)
    private boolean uncertaintyFlag;                  // true when confidence level is Low
    private String warning;
    @JsonAlias("input_check")
    private Map<String, Object> inputCheck;          // chest X-ray heuristic: score, reasons

    private String reportHash;                        // SHA-256 anchored on Solana

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class VisualAnalysis {
        private String gradcam;

        @JsonAlias("lung_segmentation")
        private String lungSegmentation;

        @JsonAlias("rib_edges")
        private String ribEdges;
        // Grad-CAM colour map with an alpha channel, at the X-ray's aspect ratio - overlaid in the UI
        private String heatmap;
        @JsonAlias("heatmap_width")
        private Integer heatmapWidth;
        @JsonAlias("heatmap_height")
        private Integer heatmapHeight;
        @JsonAlias("heatmap_label")
        private String heatmapLabel;
    }
}
