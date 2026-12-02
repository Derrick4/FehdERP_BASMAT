package com.basmat.erp.Repository;

import com.basmat.erp.Entity.TenderDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TenderDocumentRepository extends JpaRepository<TenderDocument, String> {
    List<TenderDocument> findByTenderReferenceOrderByUploadedAtDesc(String tenderReference);
    Optional<TenderDocument> findByIdAndTenderReference(String id, String tenderReference);
    void deleteByTenderReference(String tenderReference);
}