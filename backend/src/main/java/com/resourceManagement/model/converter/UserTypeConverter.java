package com.resourceManagement.model.converter;

import com.resourceManagement.model.enums.UserType;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/**
 * Converter enum UserType untuk menangani nilai lama "PM" di basis data
 * Mengubah "PM" menjadi "DEV_MANAGER" secara otomatis saat dibaca dari basis data
 */
@Converter(autoApply = true)
public class UserTypeConverter implements AttributeConverter<UserType, String> {

    @Override
    public String convertToDatabaseColumn(UserType attribute) {
        if (attribute == null) {
            return null;
        }
        return attribute.name();
    }

    @Override
    public UserType convertToEntityAttribute(String dbData) {
        if (dbData == null) {
            return null;
        }
        
        // Kompatibilitas mundur: ubah PM lama menjadi DEV_MANAGER
        if ("PM".equals(dbData)) {
            return UserType.DEV_MANAGER;
        }
        
        // Kompatibilitas mundur: ubah ADMIN lama menjadi Admin
        if ("ADMIN".equals(dbData)) {
            return UserType.Admin;
        }
        
        return UserType.valueOf(dbData);
    }
}
