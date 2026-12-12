package com.soltura.backend.auth;

import com.soltura.backend.user.UserResponse;

public record AuthResponse(String token, UserResponse user) {
}
