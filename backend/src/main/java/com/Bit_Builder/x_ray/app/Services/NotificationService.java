package com.Bit_Builder.x_ray.app.Services;

import com.Bit_Builder.x_ray.app.Repository.DoctorRepository;
import com.Bit_Builder.x_ray.app.Repository.NotificationRepository;
import com.Bit_Builder.x_ray.app.Repository.PatientRepository;
import com.Bit_Builder.x_ray.app.Repository.UserRepository;
import com.Bit_Builder.x_ray.app.entity.Notification;
import com.Bit_Builder.x_ray.app.entity.User;
import com.Bit_Builder.x_ray.app.enums.NotificationType;
import com.Bit_Builder.x_ray.app.enums.Role;
import com.Bit_Builder.x_ray.app.exception.NotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;

/**
 * In-app notifications (bell icon) stored in MongoDB, plus an optional e-mail copy when SMTP is
 * configured (SPRING_MAIL_HOST / _PORT / _USERNAME / _PASSWORD and MAIL_FROM).
 * A failing notification never breaks the action that triggered it.
 */
@Service
@Slf4j
public class NotificationService {

    @Autowired
    private NotificationRepository notificationRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private ObjectProvider<JavaMailSender> mailSender;

    @Value("${rayzo.mail.from:}")
    private String mailFrom;

    @Value("${rayzo.mail.notify:true}")
    private boolean emailNotifications;

    @Value("${rayzo.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    public boolean mailEnabled() {
        return mailFrom != null && !mailFrom.isBlank() && mailSender.getIfAvailable() != null;
    }

    public String frontendUrl() {
        return frontendUrl.replaceAll("/+$", "");
    }

    public void sendMail(String to, String subject, String text) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null || mailFrom == null || mailFrom.isBlank() || to == null) return;
        CompletableFuture.runAsync(() -> {
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                msg.setFrom(mailFrom);
                msg.setTo(to);
                msg.setSubject(subject);
                msg.setText(text);
                sender.send(msg);
            } catch (Exception e) {
                log.warn("e-mail to {} failed: {}", to, e.getMessage());
            }
        });
    }

    public void notifyUser(String userId, NotificationType type, String title, String message, String link) {
        if (userId == null) return;
        try {
            Notification n = new Notification(null, userId, type, title, message, link, false, LocalDateTime.now());
            notificationRepository.save(n);
            if (emailNotifications && mailEnabled()) {
                userRepository.findById(userId).ifPresent(u -> sendMail(u.getEmail(), "Rayzo: " + title,
                        message + "\n\nOpen Rayzo: " + frontendUrl() + (link == null ? "" : link)
                                + "\n\nThis is an automated message from Rayzo."));
            }
        } catch (Exception e) {
            log.warn("notification for user {} failed: {}", userId, e.getMessage());
        }
    }

    public void notifyDoctor(String doctorId, NotificationType type, String title, String message, String link) {
        if (doctorId == null) return;
        doctorRepository.findById(doctorId).ifPresent(d -> notifyUser(d.getUserId(), type, title, message, link));
    }

    public void notifyPatient(String patientId, NotificationType type, String title, String message, String link) {
        if (patientId == null) return;
        patientRepository.findById(patientId).ifPresent(p -> notifyUser(p.getUserId(), type, title, message, link));
    }

    public void notifyAdmins(NotificationType type, String title, String message, String link) {
        userRepository.findByRole(Role.ADMIN).forEach(a -> notifyUser(a.getId(), type, title, message, link));
    }

    // ------------------------------------------------------------------ current user

    private User user(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }

    public List<Notification> list(String email) {
        return notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(user(email).getId());
    }

    public long unreadCount(String email) {
        return notificationRepository.countByUserIdAndReadFalse(user(email).getId());
    }

    public void markRead(String id, String email) {
        Notification n = notificationRepository.findById(id).orElseThrow(() -> new NotFoundException("Notification not found"));
        if (!Objects.equals(n.getUserId(), user(email).getId())) {
            throw new AccessDeniedException("Not your notification");
        }
        n.setRead(true);
        notificationRepository.save(n);
    }

    public void markAllRead(String email) {
        List<Notification> unread = notificationRepository.findByUserIdAndReadFalse(user(email).getId());
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
    }
}
