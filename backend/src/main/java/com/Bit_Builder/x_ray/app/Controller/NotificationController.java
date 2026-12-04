package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Services.NotificationService;
import com.Bit_Builder.x_ray.app.entity.Notification;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

import static com.Bit_Builder.x_ray.app.Controller.Web.email;

@RestController
@RequestMapping("/notifications")
@Tag(name = "Notifications", description = "In-app notifications of the logged-in user")
public class NotificationController {

    @Autowired
    private NotificationService notificationService;

    @Operation(summary = "Latest 50 notifications")
    @GetMapping
    public List<Notification> list() {
        return notificationService.list(email());
    }

    @Operation(summary = "Unread count")
    @GetMapping("/unread-count")
    public Map<String, Long> unread() {
        return Map.of("count", notificationService.unreadCount(email()));
    }

    @Operation(summary = "Mark one as read")
    @PostMapping("/{id}/read")
    public Map<String, String> read(@PathVariable String id) {
        notificationService.markRead(id, email());
        return Map.of("message", "ok");
    }

    @Operation(summary = "Mark all as read")
    @PostMapping("/read-all")
    public Map<String, String> readAll() {
        notificationService.markAllRead(email());
        return Map.of("message", "ok");
    }
}
