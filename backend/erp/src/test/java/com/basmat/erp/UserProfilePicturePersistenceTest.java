package com.basmat.erp;

import com.basmat.erp.Entity.User;
import com.basmat.erp.Entity.UserProfilePicture;
import com.basmat.erp.Repository.UserProfilePictureRepository;
import com.basmat.erp.Repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@Transactional
class UserProfilePicturePersistenceTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserProfilePictureRepository profilePictureRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void persistsProfilePictureAndAvailabilityAcrossReload() {
        User user = userRepository.saveAndFlush(User.builder()
                .email("profile-" + UUID.randomUUID() + "@example.com")
                .password("encoded")
                .role("ACCOUNTANT")
                .enabled(true)
                .name("Profile User")
                .status("Active")
                .build());
        byte[] image = new byte[] { 1, 2, 3, 4, 5 };
        profilePictureRepository.saveAndFlush(UserProfilePicture.builder()
                .user(user)
                .contentType("image/png")
                .data(image)
                .build());
        user.setHasProfilePicture(true);
        userRepository.saveAndFlush(user);

        Long userId = user.getId();
        entityManager.clear();

        User reloadedUser = userRepository.findById(userId).orElseThrow();
        UserProfilePicture reloadedPicture = profilePictureRepository.findById(userId).orElseThrow();
        assertTrue(reloadedUser.isHasProfilePicture());
        assertEquals("image/png", reloadedPicture.getContentType());
        assertArrayEquals(image, reloadedPicture.getData());
    }
}
