package com.soltura.backend.deck;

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
@RequestMapping("/api/decks")
public class DeckController {

    private final DeckService deckService;

    public DeckController(DeckService deckService) {
        this.deckService = deckService;
    }

    @GetMapping
    public List<DeckResponse> list(@CurrentUserId Long userId) {
        return deckService.list(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DeckResponse create(@CurrentUserId Long userId, @Valid @RequestBody CreateDeckRequest request) {
        return deckService.create(userId, request);
    }

    @PutMapping("/{deckId}")
    public DeckResponse rename(
            @CurrentUserId Long userId,
            @PathVariable Long deckId,
            @Valid @RequestBody RenameDeckRequest request) {
        return deckService.rename(userId, deckId, request);
    }

    @DeleteMapping("/{deckId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@CurrentUserId Long userId, @PathVariable Long deckId) {
        deckService.delete(userId, deckId);
    }
}
