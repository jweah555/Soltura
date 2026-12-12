package com.soltura.backend.language;

import com.soltura.backend.auth.CurrentUserId;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/languages")
public class UserLanguageController {

    private final UserLanguageService userLanguageService;

    public UserLanguageController(UserLanguageService userLanguageService) {
        this.userLanguageService = userLanguageService;
    }

    @GetMapping
    public List<UserLanguageResponse> list(@CurrentUserId Long userId) {
        return userLanguageService.list(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserLanguageResponse add(@CurrentUserId Long userId, @Valid @RequestBody AddLanguageRequest request) {
        return userLanguageService.add(userId, request);
    }

    @PutMapping("/{language}")
    public UserLanguageResponse update(
            @CurrentUserId Long userId,
            @PathVariable Language language,
            @Valid @RequestBody UpdateLanguageRequest request) {
        return userLanguageService.update(userId, language, request);
    }

    @DeleteMapping("/{language}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@CurrentUserId Long userId, @PathVariable Language language) {
        userLanguageService.remove(userId, language);
    }
}
