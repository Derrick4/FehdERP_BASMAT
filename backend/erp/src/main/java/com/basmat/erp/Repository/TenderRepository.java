package com.basmat.erp.Repository;

import com.basmat.erp.Entity.TenderRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TenderRepository extends JpaRepository<TenderRecord, Long> {
    Optional<TenderRecord> findByReference(String reference);
    boolean existsByReference(String reference);
    List<TenderRecord> findAllByOrderByUpdatedAtDesc();
}