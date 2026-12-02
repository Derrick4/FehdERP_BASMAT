package com.basmat.erp.Repository;

import com.basmat.erp.Entity.ConstructionSite;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConstructionSitesRepository extends JpaRepository<ConstructionSite, String> {
    List<ConstructionSite> findAllByOrderByCodeAsc();
    boolean existsByOriginTenderReference(String originTenderReference);
}
