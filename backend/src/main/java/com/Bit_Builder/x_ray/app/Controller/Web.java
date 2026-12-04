package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Services.ImageStorageService;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.concurrent.TimeUnit;

/** Small helpers shared by the controllers. */
final class Web {
    private Web() {}

    static String email() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    static ResponseEntity<byte[]> image(ImageStorageService.StoredImage img) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(img.contentType()))
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .body(img.bytes());
    }
}
