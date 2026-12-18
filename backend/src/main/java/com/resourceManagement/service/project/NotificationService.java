package com.resourceManagement.service.project;

import com.resourceManagement.model.entity.Notification;
import com.resourceManagement.model.entity.User;
import com.resourceManagement.model.enums.NotificationType;
import com.resourceManagement.model.enums.UserType;
import com.resourceManagement.repository.NotificationRepository;
import com.resourceManagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    /** Permintaan ditujukan kepada siapa pun yang bertugas, sehingga semua Admin diberi notifikasi. */
    public void notifyAllAdmins(NotificationType type, String message) {
        userRepository.findByUserType(UserType.Admin)
                .forEach(admin -> createNotification(admin, type, message));
    }

    /** DevMan penanggung jawab proyek diberi tahu saat Admin atau sistem mengubah penugasan pada proyeknya. */
    public void notifyProjectDevMan(com.resourceManagement.model.entity.Project project, NotificationType type, String message) {
        if (project != null && project.getDevMan() != null) {
            createNotification(project.getDevMan(), type, message);
        }
    }

    public void createNotification(User recipient, NotificationType type, String message) {
        Notification notification = Notification.builder()
                .recipient(recipient)
                .type(type)
                .message(message)
                .isRead(false)
                .createdAt(LocalDateTime.now())
                .build();
        notificationRepository.save(notification);
    }

    public List<Notification> getNotificationsForUser(Integer userId) {
        return notificationRepository.findByRecipient_UserIdOrderByCreatedAtDesc(userId);
    }

    public List<Notification> getUnreadNotificationsForUser(Integer userId) {
        return notificationRepository.findByRecipient_UserIdAndIsReadFalse(userId);
    }

    /** recipientId diperiksa agar pengguna tidak dapat menandai notifikasi milik orang lain. */
    public void markAsRead(Integer notificationId, Integer recipientId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new RuntimeException("Notification not found"));
        if (!notification.getRecipient().getUserId().equals(recipientId)) {
            throw new RuntimeException("Notification does not belong to the current user");
        }
        notification.setIsRead(true);
        notificationRepository.save(notification);
    }

    /** Menghapus badge Activities: hanya hasil approve/reject. */
    public void markActivitiesAsRead(Integer recipientId) {
        markRead(recipientId, n -> n.getType().isActivity());
    }

    /** Menghapus badge Notifications tanpa mengubah badge Activities. */
    public void markAllAsRead(Integer recipientId) {
        markRead(recipientId, n -> !n.getType().isActivity());
    }

    private void markRead(Integer recipientId, java.util.function.Predicate<Notification> matches) {
        List<Notification> unread = notificationRepository.findByRecipient_UserIdAndIsReadFalse(recipientId)
                .stream()
                .filter(matches)
                .toList();
        unread.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(unread);
    }
}