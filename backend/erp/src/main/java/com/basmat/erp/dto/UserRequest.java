package com.basmat.erp.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.fasterxml.jackson.annotation.JsonAlias;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserRequest {
    @NotBlank
    @JsonAlias("name")
    private String fullNameEnglish;

    private String fullNameArabic;

    @NotBlank
    @Email
    private String email;

    @NotBlank
    @Size(min = 8, max = 128)
    private String password;

    private String phone;

    @NotBlank
    private String role;

    @NotBlank
    private String department;

    @NotBlank
    private String status;

    private Boolean sendEmailNotification;
}
