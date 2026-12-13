package com.soltura.backend.user;

import java.time.Instant;

public record UserResponse(
        Long id,
        String email,
        String firstName,
        String lastName,
        String displayName,
        String nativeLanguage,
        int newCardsPerDay,
        boolean admin,
        Instant createdAt) {

    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getDisplayName(),
                user.getNativeLanguage(),
                user.getNewCardsPerDay(),
                user.isAdmin(),
                user.getCreatedAt());
    }
}
