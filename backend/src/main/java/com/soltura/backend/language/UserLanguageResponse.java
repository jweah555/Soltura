package com.soltura.backend.language;

public record UserLanguageResponse(Language language, Level level) {

    public static UserLanguageResponse from(UserLanguage userLanguage) {
        return new UserLanguageResponse(userLanguage.getLanguage(), userLanguage.getLevel());
    }
}
