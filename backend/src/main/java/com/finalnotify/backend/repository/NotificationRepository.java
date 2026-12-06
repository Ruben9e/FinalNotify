package com.finalnotify.backend.repository;

import com.finalnotify.backend.model.Notification;
import com.finalnotify.backend.model.NotificationStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Data access repository for {@link Notification} records.
 */
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /**
     * Returns notifications ordered from newest to oldest.
     */
    List<Notification> findAllByOrderByCreatedAtDescIdDesc();

    /**
     * Returns notifications filtered by status, ordered from newest to oldest.
     */
    List<Notification> findByStatusOrderByCreatedAtDescIdDesc(NotificationStatus status);
}
