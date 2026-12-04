package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.entity.AiResult;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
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
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Client of the FastAPI inference service plus the first, cheap checks on an uploaded file. */
@Service
@Slf4j
public class AiService {

    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/jpg", "image/png");
    private static final int MIN_SIDE = 128;

    public record CheckedImage(byte[] bytes, String contentType, String filename, int width, int height) {}

    @Value("${ai.url}")
    private String aiUrl;

    private final RestTemplate restTemplate;
    private final RestTemplate healthTemplate;
    private final ObjectMapper mapper = new ObjectMapper();

    public AiService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(30_000);
        factory.setReadTimeout(300_000); // first call can hit a cold-starting AI host + LLM
        this.restTemplate = new RestTemplate(factory);

        SimpleClientHttpRequestFactory quick = new SimpleClientHttpRequestFactory();
        quick.setConnectTimeout(5_000);
        quick.setReadTimeout(8_000);
        this.healthTemplate = new RestTemplate(quick);
    }

    String baseUrl() {
        return aiUrl.replaceAll("/+$", "").replaceAll("/predict$", "");
    }

    private static boolean isJpeg(byte[] b) {
        return b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
    }

    private static boolean isPng(byte[] b) {
        return b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
    }

    /**
     * Type, magic bytes, decodability and minimum size. The "is this a chest X-ray?" heuristic runs in
     * the AI service, which answers 422 when the image does not look like one.
     */
    public CheckedImage validateImage(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please choose an X-ray image to upload");
        }
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!ALLOWED_TYPES.contains(type)) {
            throw new IllegalArgumentException("Only JPEG or PNG chest X-ray images are accepted");
        }
        byte[] bytes = file.getBytes();
        boolean png = isPng(bytes);
        if (!png && !isJpeg(bytes)) {
            throw new IllegalArgumentException("The file is not a valid JPEG or PNG image");
        }
        BufferedImage img;
        try {
            img = ImageIO.read(new ByteArrayInputStream(bytes));
        } catch (Exception e) {
            img = null;
        }
        if (img == null) {
            throw new IllegalArgumentException("The image could not be read - it may be damaged");
        }
        if (img.getWidth() < MIN_SIDE || img.getHeight() < MIN_SIDE) {
            throw new IllegalArgumentException("The image is too small (" + img.getWidth() + "x" + img.getHeight()
                    + "). Please upload the original X-ray, at least " + MIN_SIDE + " px on each side.");
        }
        String filename = file.getOriginalFilename() == null ? (png ? "xray.png" : "xray.jpg") : file.getOriginalFilename();
        return new CheckedImage(bytes, png ? "image/png" : "image/jpeg", filename, img.getWidth(), img.getHeight());
    }

    /** Reads FastAPI's {"detail": "..."} (or {"detail": {"message": ...}}) error body. */
    String errorDetail(String body) {
        try {
            JsonNode node = mapper.readTree(body);
            JsonNode detail = node.path("detail");
            if (detail.isTextual()) return detail.asText();
            if (detail.has("message")) return detail.get("message").asText();
        } catch (Exception ignored) {
            // not JSON
        }
        return body == null || body.isBlank() ? "unknown error" : body;
    }

    public AiResult analyzeXray(CheckedImage image) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource(image.bytes()) {
            @Override
            public String getFilename() {
                return image.filename();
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
            String detail = errorDetail(e.getResponseBodyAsString());
            if (e.getStatusCode().value() == 422 || e.getStatusCode().value() == 400) {
                throw new IllegalArgumentException(detail, e);
            }
            throw new IllegalStateException("AI service error: " + detail, e);
        } catch (ResourceAccessException e) {
            throw new IllegalStateException("AI service is unavailable (it may be waking up) - please try again in a minute", e);
        }
    }

    /** True when the AI service answers /health. */
    public boolean healthy() {
        try {
            ResponseEntity<String> r = healthTemplate.getForEntity(baseUrl() + "/health", String.class);
            return r.getStatusCode().is2xxSuccessful();
        } catch (Exception e) {
            return false;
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
        Object w = result.getInputCheck() == null ? null : result.getInputCheck().get("warning");
        String inputWarning = w instanceof String s && !s.isBlank() ? s : null;
        if (low && inputWarning != null) {
            result.setWarning("Low model confidence - interpret with caution. " + inputWarning);
        } else if (low) {
            result.setWarning("Low model confidence - interpret with caution.");
        } else if (inputWarning != null) {
            result.setWarning(inputWarning);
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
}
