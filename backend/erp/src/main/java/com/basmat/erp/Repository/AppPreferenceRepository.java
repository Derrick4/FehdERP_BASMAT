package com.basmat.erp.Repository;

import com.basmat.erp.Entity.AppPreference;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AppPreferenceRepository extends JpaRepository<AppPreference, Long> {

    List<AppPreference> findAllByUserEmail(String userEmail);

    Optional<AppPreference> findByUserEmailAndPreferenceKey(String userEmail, String preferenceKey);
}
