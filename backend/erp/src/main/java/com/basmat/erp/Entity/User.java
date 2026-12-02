package com.basmat.erp.Entity;



import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String role;

    @Column(nullable = false)
    private boolean enabled = true;

    private String name;
    private String nameArabic;
    private String phone;
    private String department;
    private String status;
    private String lastLogin;

    @Column(name = "has_profile_picture", nullable = false, columnDefinition = "boolean default false")
    private boolean hasProfilePicture;
}