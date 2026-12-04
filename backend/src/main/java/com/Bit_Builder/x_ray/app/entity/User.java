package com.Bit_Builder.x_ray.app.entity;

import com.Bit_Builder.x_ray.app.enums.Role;
import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Document(collection = "users")
@AllArgsConstructor
@NoArgsConstructor
public class User {
    @Id
    private String id;
    @NonNull
    private String FullName;
    @NonNull
    @JsonIgnore
    private String password;
    @Indexed(unique = true)
    private String email;
    private Role role;
    private LocalDateTime createdAt;

    // e-mail verification - only enforced when mail sending is configured (null = verified / legacy)
    private Boolean emailVerified;
    @JsonIgnore
    private String emailVerifyTokenHash;
    @JsonIgnore
    private LocalDateTime emailVerifyExpiresAt;

    public boolean emailIsVerified() {
        return emailVerified == null || emailVerified;
    }
}
