package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.PublicVerifyResponse;
import com.Bit_Builder.x_ray.app.Services.AiService;
import com.Bit_Builder.x_ray.app.Services.PublicService;
import com.Bit_Builder.x_ray.app.security.RateLimits;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/public")
@Tag(name = "Public", description = "No login needed: QR-code verification and health check")
public class PublicController {

    @Autowired
    private PublicService publicService;
    @Autowired
    private AiService aiService;
    @Autowired
    private RateLimits rateLimits;

    @Operation(summary = "Verify a report by id (QR code)",
            description = "Integrity check only - returns hashes, chain record and the signing doctor, never findings or patient data.")
    @GetMapping("/verify/{reportId}")
    public PublicVerifyResponse verify(@PathVariable String reportId, HttpServletRequest http) {
        rateLimits.publicVerify(RateLimits.clientIp(http));
        return publicService.verify(reportId);
    }

    @Operation(summary = "Health check", description = "Used by the frontend to wake a sleeping free-tier backend. ?deep=true also pings the AI service.")
    @GetMapping("/health")
    public Map<String, Object> health(@RequestParam(defaultValue = "false") boolean deep) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("status", "UP");
        if (deep) out.put("ai", aiService.healthy() ? "UP" : "DOWN");
        return out;
    }
}
