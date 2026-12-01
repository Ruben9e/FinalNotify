package com.finalnotify.backend.repository;

import com.finalnotify.backend.model.Notification;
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
}
