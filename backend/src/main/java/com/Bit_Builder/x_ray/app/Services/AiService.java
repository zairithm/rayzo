package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.Bit_Builder.x_ray.app.entity.XRayReport;
import com.Bit_Builder.x_ray.app.enums.Severity;
import com.Bit_Builder.x_ray.app.enums.Status;
import lombok.extern.slf4j.Slf4j;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Slf4j
public class AiService {

    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/jpg", "image/png");

    @Value("${ai.url}")
    private String aiUrl;

    @Autowired
    private BlockchainService blockchainService;

    private final RestTemplate restTemplate;

    public AiService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(30_000);
        factory.setReadTimeout(300_000); // first call can hit a cold-starting AI host + LLM
        this.restTemplate = new RestTemplate(factory);
    }

    String baseUrl() {
        return aiUrl.replaceAll("/+$", "").replaceAll("/predict$", "");
    }

    RestTemplate restTemplate() {
        return restTemplate;
    }

    public void validateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please choose an X-ray image to upload");
        }
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!ALLOWED_TYPES.contains(type)) {
            throw new IllegalArgumentException("Only JPEG or PNG chest X-ray images are accepted");
        }
    }

    public AiResult analyzeXray(MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        String filename = file.getOriginalFilename() == null ? "xray.jpg" : file.getOriginalFilename();

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return filename;
            }
        });

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);

        try {
            ResponseEntity<AiResult> response = restTemplate.postForEntity(
                    baseUrl() + "/predict", new HttpEntity<>(body, headers), AiResult.class);
            AiResult result = response.getBody();
            if (result == null || result.getProbabilities() == null) {
                throw new IllegalStateException("AI service returned an empty result");
            }
            enrich(result);
            return result;
        } catch (RestClientResponseException e) {
            throw new IllegalStateException("AI service rejected the image: " + e.getResponseBodyAsString(), e);
        } catch (org.springframework.web.client.ResourceAccessException e) {
            throw new IllegalStateException("AI service is unavailable, please try again shortly", e);
        }
    }

    private void enrich(AiResult result) {
        List<String> detected = result.getProbabilities().entrySet().stream()
                .filter(e -> !"No Finding".equals(e.getKey()) && e.getValue() >= 0.5)
                .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                .map(Map.Entry::getKey)
                .toList();
        result.setDetectedDiseases(detected);
        boolean low = "Low".equalsIgnoreCase(result.getConfidenceLevel());
        result.setUncertaintyFlag(low);
        if (low) {
            result.setWarning("Low model confidence - interpret with caution.");
        }
    }

    /** Maps the AI triage priority onto the report severity (see report section 4.4.3). */
    public String determineSeverity(String priority) {
        if (priority == null) return "NORMAL";
        return switch (priority.toUpperCase()) {
            case "CRITICAL" -> "SEVERE";
            case "HIGH" -> "MODERATE";
            case "MEDIUM" -> "MILD";
            default -> "NORMAL";
        };
    }

    /**
     * Full pipeline shared by patient and doctor uploads:
     * validate -> AI analysis -> severity -> SHA-256 -> Solana anchor -> report object (not yet saved).
     */
    public XRayReport analyzeAndBuildReport(MultipartFile file, String patientId, String doctorId) throws IOException {
        validateImage(file);
        AiResult aiResult = analyzeXray(file);

        XRayReport report = new XRayReport();
        report.setId(new ObjectId().toHexString()); // id is part of the hash, so assign it up-front
        report.setPatientId(patientId);
        report.setDoctorId(doctorId);
        report.setAiResult(aiResult);
        report.setSeverity(Severity.valueOf(determineSeverity(aiResult.getPriority())));
        report.setStatus(Status.ANALYZED);
        report.setUploadedAt(LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS));

        aiResult.setReportHash(blockchainService.computeReportHash(report));
        blockchainService.anchor(report);
        return report;
    }
}
