package com.resourceManagement.model.enums;

public enum NotificationType {
    PROJECT_CREATED,
    PROJECT_REQUEST,
    RESOURCE_REQUEST,
    APPROVAL_RESULT,
    EXPIRY_REMINDER;

    /**
     * Hasil approve/reject muncul di halaman Activities; selain itu masuk ke
     * halaman Notifications. Tiap badge hanya menghapus kelompoknya sendiri.
     */
    public boolean isActivity() {
        return this == APPROVAL_RESULT;
    }
}