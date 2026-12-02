package com.basmat.erp.Repository;

import com.basmat.erp.Entity.HumanResourcesDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface HumanResourcesDocumentRepository extends JpaRepository<HumanResourcesDocument, String> {

    Optional<HumanResourcesDocument> findByStorageKeyAndUserEmail(String storageKey, String userEmail);
}
