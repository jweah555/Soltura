package com.soltura.backend.auth;

public record AuthOptionsResponse(boolean signupsEnabled, boolean passwordResetEnabled) {
}
