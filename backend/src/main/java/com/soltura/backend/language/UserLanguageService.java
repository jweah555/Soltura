package com.soltura.backend.language;

import com.soltura.backend.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class UserLanguageService {

    private final UserLanguageRepository userLanguageRepository;
    private final UserRepository userRepository;

    public UserLanguageService(UserLanguageRepository userLanguageRepository, UserRepository userRepository) {
        this.userLanguageRepository = userLanguageRepository;
        this.userRepository = userRepository;
    }

    public List<UserLanguageResponse> list(Long userId) {
        return userLanguageRepository.findByUserIdOrderById(userId).stream()
                .map(UserLanguageResponse::from)
                .toList();
    }

    @Transactional
    public UserLanguageResponse add(Long userId, AddLanguageRequest request) {
        if (userLanguageRepository.findByUserIdAndLanguage(userId, request.language()).isPresent()) {
            throw alreadyAdded();
        }
        UserLanguage userLanguage = new UserLanguage(
                userRepository.getReferenceById(userId), request.language(), request.level());
        try {
            return UserLanguageResponse.from(userLanguageRepository.saveAndFlush(userLanguage));
        } catch (DataIntegrityViolationException e) {
            throw alreadyAdded();
        }
    }

    @Transactional
    public UserLanguageResponse update(Long userId, Language language, UpdateLanguageRequest request) {
        UserLanguage userLanguage = find(userId, language);
        userLanguage.setLevel(request.level());
        return UserLanguageResponse.from(userLanguage);
    }

    @Transactional
    public void remove(Long userId, Language language) {
        userLanguageRepository.delete(find(userId, language));
    }

    private UserLanguage find(Long userId, Language language) {
        return userLanguageRepository.findByUserIdAndLanguage(userId, language)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Language not found"));
    }

    private ResponseStatusException alreadyAdded() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Language is already added");
    }
}
