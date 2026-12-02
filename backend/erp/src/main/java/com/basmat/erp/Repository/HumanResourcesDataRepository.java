package com.basmat.erp.Repository;

import com.basmat.erp.Entity.HumanResourcesData;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface HumanResourcesDataRepository extends JpaRepository<HumanResourcesData, Long> {

    Optional<HumanResourcesData> findByUserEmail(String userEmail);
}
