package com.soltura.backend.auth;

import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import com.soltura.backend.user.UserResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Service
public class AuthService {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, TokenService tokenService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
    }

    public AuthResponse register(RegisterRequest request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long");
        }
        String email = request.email().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmail(email).isPresent()) {
            throw emailTaken();
        }
        User user = new User(
                email,
                passwordEncoder.encode(request.password()),
                request.displayName().strip(),
                request.nativeLanguage());
        try {
            return respond(userRepository.saveAndFlush(user));
        } catch (DataIntegrityViolationException e) {
            throw emailTaken();
        }
    }

    public AuthResponse login(LoginRequest request) {
        return userRepository.findByEmail(request.email().strip())
                .filter(user -> passwordEncoder.matches(request.password(), user.getPasswordHash()))
                .map(this::respond)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect email or password"));
    }

    private AuthResponse respond(User user) {
        return new AuthResponse(tokenService.createToken(user), UserResponse.from(user));
    }

    private ResponseStatusException emailTaken() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered");
    }
}
