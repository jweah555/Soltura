package com.soltura.backend.settings;

import com.soltura.backend.auth.CurrentUserId;
import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final AppSettings appSettings;

    public AdminController(UserRepository userRepository, AppSettings appSettings) {
        this.userRepository = userRepository;
        this.appSettings = appSettings;
    }

    @PutMapping("/settings")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateSettings(@CurrentUserId Long userId, @Valid @RequestBody UpdateSettingsRequest request) {
        if (!userRepository.findById(userId).map(User::isAdmin).orElse(false)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only an admin can change this");
        }
        appSettings.setSignupsEnabled(request.signupsEnabled());
    }
}
