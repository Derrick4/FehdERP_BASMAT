package com.basmat.erp.Entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(
        name = "notification_read_states",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_notification_read_state_user_id",
                columnNames = {"user_email", "notification_id"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class NotificationReadState {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_email", nullable = false, length = 254)
    private String userEmail;

    @Column(name = "notification_id", nullable = false, length = 240)
    private String notificationId;

    @Column(name = "read_at", nullable = false)
    private Instant readAt;
}
