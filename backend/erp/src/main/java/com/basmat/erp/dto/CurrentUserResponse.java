package com.basmat.erp.dto;

public record CurrentUserResponse(
        String email,
        String role,
        String name,
        String nameArabic,
        String department,
        boolean hasProfilePicture
) {}
