package com.basmat.erp.dto.notification;

public record NotificationResponse(
        String id,
        String title,
        String message,
        String date,
        String severity,
        String route,
        boolean read
) {}
