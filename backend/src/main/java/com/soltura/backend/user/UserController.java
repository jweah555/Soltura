package com.soltura.backend.user;

import com.soltura.backend.auth.CurrentUserId;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    public UserResponse me(@CurrentUserId Long userId) {
        return UserResponse.from(find(userId));
    }

    @PutMapping("/me")
    public UserResponse update(@CurrentUserId Long userId, @Valid @RequestBody UpdateUserRequest request) {
        User user = find(userId);
        user.setNewCardsPerDay(request.newCardsPerDay());
        return UserResponse.from(userRepository.save(user));
    }

    private User find(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account no longer exists"));
    }
}
