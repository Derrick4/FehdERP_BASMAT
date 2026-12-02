package com.basmat.erp.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {
    private Long id;
    private String fullNameEnglish;
    private String fullNameArabic;
    /** Kept for compatibility with existing frontend consumers. */
    private String name;
    private String nameArabic;
    private String email;
    private String phone;
    private String role;
    private String department;
    private String status;
    private String lastLogin;
    private boolean hasProfilePicture;
}
