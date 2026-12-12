package com.soltura.backend.language;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserLanguageRepository extends JpaRepository<UserLanguage, Long> {

    List<UserLanguage> findByUserIdOrderById(Long userId);

    Optional<UserLanguage> findByUserIdAndLanguage(Long userId, Language language);
}
