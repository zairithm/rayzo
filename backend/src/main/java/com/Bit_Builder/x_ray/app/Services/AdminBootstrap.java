package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.enums.Role;
import com.Bit_Builder.x_ray.app.security.PasswordPolicy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/** Creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD on startup (admins cannot self-register). */
@Component
@Slf4j
public class AdminBootstrap implements ApplicationRunner {

    @Autowired
    private UserRepository userRepository;
    @Autowired
    private BCryptPasswordEncoder passwordEncoder;

    @Value("${rayzo.admin.email:}")
    private String adminEmail;
    @Value("${rayzo.admin.password:}")
    private String adminPassword;
    @Value("${rayzo.admin.name:Rayzo Admin}")
    private String adminName;

    @Override
    public void run(ApplicationArguments args) {
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            log.info("No ADMIN_EMAIL / ADMIN_PASSWORD set - admin panel has no account.");
            return;
        }
        String email = PasswordPolicy.normalizeEmail(adminEmail);
        try {
            PasswordPolicy.checkEmail(email);
            PasswordPolicy.check(adminPassword, email);
        } catch (IllegalArgumentException e) {
            log.error("Admin account not created: {}", e.getMessage());
            return;
        }
        User existing = userRepository.findByEmail(email).orElse(null);
        if (existing != null) {
            if (existing.getRole() != Role.ADMIN) {
                log.error("ADMIN_EMAIL {} belongs to a {} account - choose another e-mail.", email, existing.getRole());
            }
            return;
        }
        User admin = new User();
        admin.setFullName(adminName);
        admin.setEmail(email);
        admin.setPassword(passwordEncoder.encode(adminPassword));
        admin.setRole(Role.ADMIN);
        admin.setCreatedAt(LocalDateTime.now());
        admin.setEmailVerified(true);
        userRepository.save(admin);
        log.info("Admin account {} created.", email);
    }
}
