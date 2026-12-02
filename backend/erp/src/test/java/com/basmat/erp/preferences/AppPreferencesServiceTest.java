package com.basmat.erp.preferences;

import com.basmat.erp.Entity.AppPreference;
import com.basmat.erp.Repository.AppPreferenceRepository;
import com.basmat.erp.Service.AppPreferencesService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AppPreferencesServiceTest {

    @Mock
    private AppPreferenceRepository repository;

    private AppPreferencesService service;

    @BeforeEach
    void setUp() {
        service = new AppPreferencesService(repository);
    }

    @Test
    void allowsWorkspaceThemeLanguageAndNotificationPreferences() {
        when(repository.findByUserEmailAndPreferenceKey(anyString(), anyString()))
                .thenReturn(Optional.empty());

        service.savePreference("USER@example.com", "app.theme", "dark");
        service.savePreference("user@example.com", "app.language", "ar");
        service.savePreference("user@example.com", "app.notification-badge", "disabled");

        ArgumentCaptor<AppPreference> savedPreference = ArgumentCaptor.forClass(AppPreference.class);
        verify(repository, org.mockito.Mockito.times(3)).save(savedPreference.capture());
        assertEquals("user@example.com", savedPreference.getAllValues().get(0).getUserEmail());
        assertEquals("app.theme", savedPreference.getAllValues().get(0).getPreferenceKey());
        assertEquals("dark", savedPreference.getAllValues().get(0).getPreferenceValue());
        assertEquals("app.language", savedPreference.getAllValues().get(1).getPreferenceKey());
        assertEquals("app.notification-badge", savedPreference.getAllValues().get(2).getPreferenceKey());
    }

    @Test
    void rejectsUnsupportedValuesForWorkspacePreferences() {
        assertThrows(
                AppPreferencesService.PreferenceValidationException.class,
                () -> service.savePreference("user@example.com", "app.theme", "blue")
        );
    }

    @Test
    void continuesRejectingUnknownPreferenceKeys() {
        assertThrows(
                AppPreferencesService.PreferenceValidationException.class,
                () -> service.savePreference("user@example.com", "app.unknown", "value")
        );
    }
}
