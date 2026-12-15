package com.soltura.backend.reader;

import com.soltura.backend.auth.CurrentUserId;
import com.soltura.backend.language.Language;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reader")
public class ReaderController {

    private final ReaderService readerService;

    public ReaderController(ReaderService readerService) {
        this.readerService = readerService;
    }

    @GetMapping("/{language}/words")
    public ReaderWordsResponse words(@CurrentUserId Long userId, @PathVariable Language language) {
        return readerService.words(userId, language);
    }

    @PostMapping("/{language}/words")
    public ReaderWordResponse learn(
            @CurrentUserId Long userId,
            @PathVariable Language language,
            @Valid @RequestBody ReaderWordRequest request) {
        return readerService.learn(userId, language, request);
    }

    @PostMapping("/{language}/words/known")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addKnown(
            @CurrentUserId Long userId,
            @PathVariable Language language,
            @Valid @RequestBody KnownWordsRequest request) {
        readerService.addKnown(userId, language, request.words());
    }

    @PostMapping("/words/{wordId}/known")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markKnown(@CurrentUserId Long userId, @PathVariable Long wordId) {
        readerService.markKnown(userId, wordId);
    }

    @DeleteMapping("/words/{wordId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@CurrentUserId Long userId, @PathVariable Long wordId) {
        readerService.remove(userId, wordId);
    }
}
