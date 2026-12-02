package com.basmat.erp.Service;

import com.basmat.erp.Entity.AppPreference;
import com.basmat.erp.Repository.AppPreferenceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AppPreferencesService {

    private static final Set<String> ALLOWED_KEYS = Set.of(
            "construction-sites.active-tab",
            "construction-sites.project-tab",
            "construction-sites.selected-project",
            "tenders.active-tab",
            "tenders.selected-tender",
            "tenders.pipeline-view",
            "tenders.pipeline-search",
            "tenders.pipeline-sector",
            "invoices.activeRole",
            "invoices.activeView",
            "app.theme",
            "app.language",
            "app.notification-badge"
    );
    private static final Map<String, Set<String>> ALLOWED_VALUES = Map.of(
            "app.theme", Set.of("light", "dark"),
            "app.language", Set.of("en", "ar"),
            "app.notification-badge", Set.of("enabled", "disabled")
    );

    private final AppPreferenceRepository repository;

    @Transactional(readOnly = true)
    public Map<String, String> getPreferences(String userEmail) {
        Map<String, String> preferences = new LinkedHashMap<>();
        repository.findAllByUserEmail(normalizeEmail(userEmail)).forEach(preference ->
                preferences.put(preference.getPreferenceKey(), preference.getPreferenceValue())
        );
        return preferences;
    }

    @Transactional
    public void savePreference(String userEmail, String key, String value) {
        if (!isAllowedKey(key)) {
            throw new PreferenceValidationException("Unsupported preference key.");
        }
        if (value == null || value.length() > 500) {
            throw new PreferenceValidationException("Preference value must be 500 characters or fewer.");
        }
        Set<String> allowedValues = ALLOWED_VALUES.get(key);
        if (allowedValues != null && !allowedValues.contains(value)) {
            throw new PreferenceValidationException("Unsupported value for preference key.");
        }

        String email = normalizeEmail(userEmail);
        AppPreference preference = repository.findByUserEmailAndPreferenceKey(email, key)
                .orElseGet(AppPreference::new);
        preference.setUserEmail(email);
        preference.setPreferenceKey(key);
        preference.setPreferenceValue(value);
        repository.save(preference);
    }

    private boolean isAllowedKey(String key) {
        return key != null && (ALLOWED_KEYS.contains(key) ||
                key.matches("construction-sites\\.critical-path\\.[A-Za-z0-9-]{1,40}"));
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new PreferenceValidationException("Authenticated user is required.");
        }
        return email.trim().toLowerCase();
    }

    public static class PreferenceValidationException extends RuntimeException {
        public PreferenceValidationException(String message) {
            super(message);
        }
    }
}
