package com.basmat.erp.Service;

import com.basmat.erp.Entity.User;
import com.basmat.erp.Entity.UserProfilePicture;
import com.basmat.erp.Repository.UserRepository;
import com.basmat.erp.Repository.RefreshTokenRepository;
import com.basmat.erp.Repository.UserProfilePictureRepository;
import com.basmat.erp.Security.UserRole;
import com.basmat.erp.dto.UserRequest;
import com.basmat.erp.dto.UserResponse;
import com.basmat.erp.dto.UserUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserProfilePictureRepository userProfilePictureRepository;
    private final PasswordEncoder passwordEncoder;

    private static final long MAX_PROFILE_PICTURE_BYTES = 2L * 1024 * 1024;
    private static final int MAX_PROFILE_PICTURE_DIMENSION = 2048;

    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public UserResponse getUserById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return mapToResponse(user);
    }

    public UserResponse createUser(UserRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateEmailException();
        }

        String status = request.getStatus().trim();
        User user = User.builder()
                .name(request.getFullNameEnglish().trim())
                .nameArabic(trimToNull(request.getFullNameArabic()))
                .email(email)
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(trimToNull(request.getPhone()))
                .role(normalizeRole(request.getRole()))
                .department(request.getDepartment().trim())
                .status(status)
                .enabled(!"Suspended".equalsIgnoreCase(status)
                        && !"Pending".equalsIgnoreCase(status))
                .build();

        User savedUser = userRepository.save(user);
        return mapToResponse(savedUser);
    }

    @Transactional
    public UserResponse createUser(UserRequest request, MultipartFile profilePicture) {
        PictureData picture = validateProfilePicture(profilePicture);
        UserResponse created = createUser(request);
        User user = userRepository.findById(created.getId())
                .orElseThrow(() -> new IllegalStateException("Created user could not be reloaded."));
        userProfilePictureRepository.save(UserProfilePicture.builder()
                .user(user)
                .contentType(picture.contentType())
                .data(picture.data())
                .build());
        user.setHasProfilePicture(true);
        return mapToResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public ProfilePicture getProfilePicture(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        return toProfilePicture(userProfilePictureRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile picture not found.")));
    }

    @Transactional
    public UserResponse updateProfilePicture(Long id, MultipartFile file) {
        PictureData picture = validateProfilePicture(file);
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        UserProfilePicture storedPicture = userProfilePictureRepository.findById(id)
                .orElseGet(() -> UserProfilePicture.builder().user(user).build());
        storedPicture.setUser(user);
        storedPicture.setContentType(picture.contentType());
        storedPicture.setData(picture.data());
        userProfilePictureRepository.save(storedPicture);
        user.setHasProfilePicture(true);
        return mapToResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public ProfilePicture getProfilePictureByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        return toProfilePicture(userProfilePictureRepository.findById(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile picture not found.")));
    }

    public UserResponse updateUser(Long id, UserUpdateRequest request) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));

        user.setName(request.getFullNameEnglish().trim());
        user.setNameArabic(trimToNull(request.getFullNameArabic()));
        user.setPhone(request.getPhone());
        user.setRole(normalizeRole(request.getRole()));
        user.setDepartment(request.getDepartment().trim());
        String status = request.getStatus().trim();
        user.setStatus(status);
        user.setEnabled(!"Suspended".equalsIgnoreCase(status)
            && !"Pending".equalsIgnoreCase(status));

        // Update password if provided
        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            user.setPassword(passwordEncoder.encode(request.getPassword()));
        }

        User updatedUser = userRepository.save(user);
        return mapToResponse(updatedUser);
    }

    public UserResponse updateUserStatus(Long id, String status) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if ("admin@basmat.sa".equalsIgnoreCase(user.getEmail())) {
            throw new ProtectedAdminException();
        }

        String normalizedStatus = status.trim();
        user.setStatus(normalizedStatus);
        user.setEnabled(!"Suspended".equalsIgnoreCase(normalizedStatus)
                && !"Pending".equalsIgnoreCase(normalizedStatus));

        return mapToResponse(userRepository.save(user));
    }

    @Transactional
    public void deleteUser(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if ("admin@basmat.sa".equalsIgnoreCase(user.getEmail())) {
            throw new ProtectedAdminException();
        }

        try {
            userProfilePictureRepository.deleteById(id);
            refreshTokenRepository.deleteByUserId(id);
            userRepository.delete(user);
            userRepository.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new LinkedRecordsException();
        }
    }

    public List<UserResponse> filterUsers(String query, String role, String department, String status) {
        List<User> users = userRepository.findAll();
        String roleCode = role == null || role.equalsIgnoreCase("all")
                ? null
                : normalizeRole(role);

        return users.stream()
                .filter(user -> query == null || query.isEmpty() ||
                        user.getName().toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT)) ||
                        user.getEmail().toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT)))
                .filter(user -> roleCode == null || normalizeRole(user.getRole()).equals(roleCode))
                .filter(user -> department == null || department.equals("all") ||
                        user.getDepartment().equalsIgnoreCase(department))
                .filter(user -> status == null || status.equals("all") ||
                        user.getStatus().equalsIgnoreCase(status))
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public long getTotalUsers() {
        return userRepository.count();
    }

    public long getActiveUsers() {
        return userRepository.findAll().stream()
                .filter(user -> "Active".equalsIgnoreCase(user.getStatus()))
                .count();
    }

    public long getAdminUsers() {
        return userRepository.findAll().stream()
                .filter(user -> "ADMIN".equalsIgnoreCase(user.getRole()))
                .count();
    }

    public long getPendingUsers() {
        return userRepository.findAll().stream()
                .filter(user -> "Pending".equalsIgnoreCase(user.getStatus()))
                .count();
    }

    private UserResponse mapToResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
            .fullNameEnglish(user.getName())
            .fullNameArabic(user.getNameArabic())
                .name(user.getName())
            .nameArabic(user.getNameArabic())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .department(user.getDepartment())
                .status(user.getStatus())
                .lastLogin(user.getLastLogin())
                .hasProfilePicture(user.isHasProfilePicture())
                .build();
    }

    private PictureData validateProfilePicture(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ProfilePictureValidationException("Choose a profile picture to upload.");
        }
        if (file.getSize() > MAX_PROFILE_PICTURE_BYTES) {
            throw new ProfilePictureValidationException("Profile pictures must be 2 MB or smaller.");
        }

        try {
            byte[] data = file.getBytes();
            try (ImageInputStream imageStream = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
                if (imageStream == null) {
                    throw new ProfilePictureValidationException("The selected file is not a valid image.");
                }
                Iterator<ImageReader> readers = ImageIO.getImageReaders(imageStream);
                if (!readers.hasNext()) {
                    throw new ProfilePictureValidationException("Use a PNG or JPEG image.");
                }

                ImageReader reader = readers.next();
                try {
                    reader.setInput(imageStream, true, true);
                    String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                    String contentType = switch (format) {
                        case "png" -> "image/png";
                        case "jpeg", "jpg" -> "image/jpeg";
                        default -> throw new ProfilePictureValidationException("Use a PNG or JPEG image.");
                    };
                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if (width <= 0 || height <= 0
                            || width > MAX_PROFILE_PICTURE_DIMENSION
                            || height > MAX_PROFILE_PICTURE_DIMENSION) {
                        throw new ProfilePictureValidationException(
                                "Profile pictures must be no larger than 2048 by 2048 pixels."
                        );
                    }
                    if (reader.read(0) == null) {
                        throw new ProfilePictureValidationException("The selected file is not a valid image.");
                    }
                    return new PictureData(data, contentType);
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException exception) {
            throw new ProfilePictureValidationException("The selected image could not be read.");
        }
    }

    private ProfilePicture toProfilePicture(UserProfilePicture picture) {
        return new ProfilePicture(picture.getData(), picture.getContentType());
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private String normalizeRole(String role) {
        try {
            return UserRole.fromValue(role).code();
        } catch (IllegalArgumentException exception) {
            throw new InvalidRoleException();
        }
    }

    public static class DuplicateEmailException extends RuntimeException {
        public DuplicateEmailException() {
            super("Email address is already registered.");
        }
    }

    public static class InvalidRoleException extends RuntimeException {
        public InvalidRoleException() {
            super("Unsupported user role.");
        }
    }

    public static class LinkedRecordsException extends RuntimeException {
        public LinkedRecordsException() {
            super("This user is linked to other records and cannot be deleted.");
        }
    }

    public static class ProtectedAdminException extends RuntimeException {
        public ProtectedAdminException() {
            super("The canonical administrator account cannot be deleted.");
        }
    }

    public static class ProfilePictureValidationException extends RuntimeException {
        public ProfilePictureValidationException(String message) {
            super(message);
        }
    }

    private record PictureData(byte[] data, String contentType) {}

    public record ProfilePicture(byte[] data, String contentType) {}
}
