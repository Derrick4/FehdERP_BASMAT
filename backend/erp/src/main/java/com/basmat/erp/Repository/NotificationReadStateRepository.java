package com.basmat.erp.Repository;

import com.basmat.erp.Entity.NotificationReadState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificationReadStateRepository extends JpaRepository<NotificationReadState, Long> {

    List<NotificationReadState> findAllByUserEmail(String userEmail);

    Optional<NotificationReadState> findByUserEmailAndNotificationId(String userEmail, String notificationId);
}
