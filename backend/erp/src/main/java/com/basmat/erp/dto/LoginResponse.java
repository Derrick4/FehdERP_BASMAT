package com.basmat.erp.dto;



import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class LoginResponse {

    private String token;
    private String email;
    private String role;
    private String name;
    private String nameArabic;
    private String department;
    private boolean hasProfilePicture;
}