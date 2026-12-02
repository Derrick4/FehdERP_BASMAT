package com.basmat.erp;

import com.basmat.erp.Entity.User;
import com.basmat.erp.Entity.UserProfilePicture;
import com.basmat.erp.Repository.RefreshTokenRepository;
import com.basmat.erp.Repository.UserProfilePictureRepository;
import com.basmat.erp.Repository.UserRepository;
import com.basmat.erp.Service.UserService;
import com.basmat.erp.dto.UserRequest;
import com.basmat.erp.dto.UserUpdateRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.atomic.AtomicReference;
import java.util.Optional;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private UserProfilePictureRepository userProfilePictureRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    void createsUsersWithCanonicalRoleCodes() {
        when(userRepository.existsByEmail("manager@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("encoded");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var created = userService.createUser(UserRequest.builder()
                .fullNameEnglish("Manager")
                .email(" Manager@Example.com ")
                .password("Password123!")
                .role("General Manager")
                .department("Executive Office")
                .status("Active")
                .build());

        assertEquals("GM", created.getRole());
        assertNull(created.getLastLogin());
        verify(userRepository).save(any(User.class));
    }

    @Test
    void updatesUsersWithCanonicalRoleCodes() {
        User user = User.builder()
                .id(3L)
                .email("finance@example.com")
                .password("encoded")
                .role("ACCOUNTANT")
                .enabled(true)
                .name("Accountant")
                .department("Finance & Accounting")
                .status("Active")
                .build();
        when(userRepository.findById(3L)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);
        when(passwordEncoder.encode("NewPassword123!")).thenReturn("updated-encoded");

        var updated = userService.updateUser(3L, UserUpdateRequest.builder()
                .fullNameEnglish("Finance Manager")
                .role("Finance Manager")
                .department("Finance & Accounting")
                .status("Active")
                .password("NewPassword123!")
                .build());

        assertEquals("FINANCE", updated.getRole());
        assertEquals("updated-encoded", user.getPassword());
    }

    @Test
    void rejectsUnsupportedRoles() {
        when(userRepository.existsByEmail("user@example.com")).thenReturn(false);

        assertThrows(UserService.InvalidRoleException.class, () -> userService.createUser(
                UserRequest.builder()
                        .fullNameEnglish("User")
                        .email("user@example.com")
                        .password("Password123!")
                        .role("Unknown")
                        .department("Finance & Accounting")
                        .status("Active")
                        .build()
        ));
    }

    @Test
    void createsUsersWithFinanceTeamRoleCode() {
        when(userRepository.existsByEmail("team@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("encoded");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var created = userService.createUser(UserRequest.builder()
                .fullNameEnglish("Finance Team")
                .email("team@example.com")
                .password("Password123!")
                .role("Finance Team")
                .department("Finance & Accounting")
                .status("Active")
                .build());

        assertEquals("FINANCE_TEAM", created.getRole());
    }

    @Test
    void createsUserWithValidatedProfilePicture() throws Exception {
        when(userRepository.existsByEmail("picture@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("encoded");
        AtomicReference<User> storedUser = new AtomicReference<>();
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(21L);
            storedUser.set(saved);
            return saved;
        });
        when(userRepository.findById(21L)).thenAnswer(invocation -> Optional.of(storedUser.get()));

        ByteArrayOutputStream imageBytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "png", imageBytes);
        MockMultipartFile picture = new MockMultipartFile(
                "profilePicture", "photo.png", "image/png", imageBytes.toByteArray());

        var created = userService.createUser(UserRequest.builder()
                .fullNameEnglish("Picture User")
                .email("picture@example.com")
                .password("Password123!")
                .role("Accountant")
                .department("Finance & Accounting")
                .status("Active")
                .build(), picture);

        assertEquals(21L, created.getId());
        assertTrue(created.isHasProfilePicture());
        verify(userProfilePictureRepository).save(any(UserProfilePicture.class));
    }

    @Test
    void replacesProfilePictureForAnExistingUser() throws Exception {
        User user = User.builder()
                .id(22L)
                .email("existing-picture@example.com")
                .password("encoded")
                .role("ADMIN")
                .enabled(true)
                .name("Existing User")
                .status("Active")
                .build();
        UserProfilePicture storedPicture = UserProfilePicture.builder()
                .user(user)
                .contentType("image/jpeg")
                .data(new byte[] { 1 })
                .build();
        when(userRepository.findById(22L)).thenReturn(Optional.of(user));
        when(userProfilePictureRepository.findById(22L)).thenReturn(Optional.of(storedPicture));
        when(userRepository.save(user)).thenReturn(user);

        ByteArrayOutputStream imageBytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "png", imageBytes);
        MockMultipartFile picture = new MockMultipartFile(
                "profilePicture", "photo.png", "image/png", imageBytes.toByteArray());

        var updated = userService.updateProfilePicture(22L, picture);

        assertTrue(updated.isHasProfilePicture());
        assertTrue(user.isHasProfilePicture());
        assertEquals("image/png", storedPicture.getContentType());
        assertTrue(java.util.Arrays.equals(imageBytes.toByteArray(), storedPicture.getData()));
        verify(userProfilePictureRepository).save(storedPicture);
    }

    @Test
    void rejectsNonImageProfilePictureBeforeCreatingUser() {
        MockMultipartFile picture = new MockMultipartFile(
                "profilePicture", "photo.png", "image/png", "not an image".getBytes());

        assertThrows(UserService.ProfilePictureValidationException.class, () -> userService.createUser(
                UserRequest.builder()
                        .fullNameEnglish("Picture User")
                        .email("picture@example.com")
                        .password("Password123!")
                        .role("Accountant")
                        .department("Finance & Accounting")
                        .status("Active")
                        .build(),
                picture
        ));
        verify(userRepository, org.mockito.Mockito.never()).save(any(User.class));
    }

    @Test
    void filtersFinanceTeamUsingDisplayNameOrCanonicalCode() {
        User user = User.builder()
                .id(10L)
                .email("finance-team@example.com")
                .password("encoded")
                .role("FINANCE_TEAM")
                .enabled(true)
                .name("Finance Team User")
                .department("Finance & Accounting")
                .status("Active")
                .build();
        User legacyUser = User.builder()
                .id(11L)
                .email("legacy-team@example.com")
                .password("encoded")
                .role("Finance Team")
                .enabled(true)
                .name("Legacy Finance Team User")
                .department("Finance & Accounting")
                .status("Active")
                .build();
        when(userRepository.findAll()).thenReturn(List.of(user, legacyUser));

        assertEquals(2, userService.filterUsers(null, "Finance Team", null, null).size());
        assertEquals(2, userService.filterUsers(null, "FINANCE_TEAM", null, null).size());
        assertThrows(UserService.InvalidRoleException.class,
                () -> userService.filterUsers(null, "Finance Executive", null, null));
    }

    @Test
    void deletesRefreshTokensBeforeDeletingAUser() {
        User user = User.builder().id(8L).email("user@example.com").build();
        when(userRepository.findById(8L)).thenReturn(Optional.of(user));
        var deletionOrder = inOrder(refreshTokenRepository, userRepository);

        userService.deleteUser(8L);

        deletionOrder.verify(refreshTokenRepository).deleteByUserId(8L);
        deletionOrder.verify(userRepository).delete(user);
        deletionOrder.verify(userRepository).flush();
    }

    @Test
    void reportsWhenAUserHasLinkedRecords() {
        User user = User.builder().id(9L).email("linked@example.com").build();
        when(userRepository.findById(9L)).thenReturn(Optional.of(user));
        doThrow(new DataIntegrityViolationException("linked record"))
                .when(userRepository).flush();

        assertThrows(UserService.LinkedRecordsException.class,
                () -> userService.deleteUser(9L));
        verify(refreshTokenRepository).deleteByUserId(9L);
    }
}
