package com.basmat.erp.Security;

import java.util.Locale;
import java.util.Map;

public enum UserRole {
    ADMIN,
    GM,
    FINANCE,
    FINANCE_TEAM,
    ACCOUNTANT,
    PM,
    ENGINEER,
    PROCUREMENT;

    private static final Map<String, UserRole> ROLE_ALIASES = Map.ofEntries(
            Map.entry("ADMIN", ADMIN),
            Map.entry("GENERAL MANAGER", GM),
            Map.entry("GM", GM),
            Map.entry("FINANCE MANAGER", FINANCE),
            Map.entry("FINANCE", FINANCE),
            Map.entry("FINANCE TEAM", FINANCE_TEAM),
            Map.entry("FINANCE_TEAM", FINANCE_TEAM),
            Map.entry("ACCOUNTANT", ACCOUNTANT),
            Map.entry("PROJECT MANAGER", PM),
            Map.entry("PM", PM),
            Map.entry("SITE ENGINEER", ENGINEER),
            Map.entry("ENGINEER", ENGINEER),
            Map.entry("PROCUREMENT", PROCUREMENT)
    );

    public static UserRole fromValue(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("User role is required.");
        }

        UserRole role = ROLE_ALIASES.get(value.trim().toUpperCase(Locale.ROOT));
        if (role == null) {
            throw new IllegalArgumentException("Unsupported user role.");
        }
        return role;
    }

    public String code() {
        return name();
    }

    public String authority() {
        return "ROLE_" + code();
    }
}
