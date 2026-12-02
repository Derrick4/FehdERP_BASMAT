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

@Entity
@Table(
        name = "app_preferences",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_app_preferences_user_key",
                columnNames = {"user_email", "preference_key"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class AppPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_email", nullable = false, length = 254)
    private String userEmail;

    @Column(name = "preference_key", nullable = false, length = 120)
    private String preferenceKey;

    @Column(name = "preference_value", nullable = false, length = 500)
    private String preferenceValue;
}
