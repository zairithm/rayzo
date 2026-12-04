package com.Bit_Builder.x_ray.app.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.Date;

/** One row per issued refresh token; only its SHA-256 is stored. Rotated on every use. */
@Document(collection = "refresh_tokens")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RefreshToken {
    @Id
    private String id;
    @Indexed(unique = true)
    private String tokenHash;
    @Indexed
    private String userId;
    @Indexed(expireAfter = "0s")    // MongoDB TTL index removes expired rows
    private Date expiresAt;
    private Date createdAt;
}
