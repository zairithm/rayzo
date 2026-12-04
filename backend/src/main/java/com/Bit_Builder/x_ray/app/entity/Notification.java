package com.Bit_Builder.x_ray.app.entity;

import com.Bit_Builder.x_ray.app.enums.NotificationType;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "notifications")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Notification {
    @Id
    private String id;
    @Indexed
    private String userId;
    private NotificationType type;
    private String title;
    private String message;
    private String link;        // frontend route to open
    private boolean read;
    private LocalDateTime createdAt;
}
