package com.soltura.backend.auth;

import com.soltura.backend.settings.AppSettings;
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
    private final AppSettings appSettings;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            TokenService tokenService,
            AppSettings appSettings) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.appSettings = appSettings;
    }

    public boolean signupsEnabled() {
        return appSettings.signupsEnabled();
    }

    public AuthResponse register(RegisterRequest request) {
        if (!signupsEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "New sign-ups are closed right now");
        }
        return respond(create(request, false));
    }

    void createAdmin(RegisterRequest request) {
        create(request, true);
    }

    private User create(RegisterRequest request, boolean admin) {
        String email = request.email().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmail(email).isPresent()) {
            throw emailTaken();
        }
        User user = new User(
                email,
                hashPassword(request.password()),
                request.firstName().strip(),
                request.lastName().strip(),
                request.nativeLanguage());
        user.setAdmin(admin);
        try {
            return userRepository.saveAndFlush(user);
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

    String hashPassword(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long");
        }
        return passwordEncoder.encode(password);
    }

    private AuthResponse respond(User user) {
        return new AuthResponse(tokenService.createToken(user), UserResponse.from(user));
    }

    private ResponseStatusException emailTaken() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered");
    }
}
