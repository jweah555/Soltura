package com.soltura.backend.card;

import com.soltura.backend.auth.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.data.web.PagedModel;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class CardController {

    private final CardService cardService;
    private final CardImportService cardImportService;

    public CardController(CardService cardService, CardImportService cardImportService) {
        this.cardService = cardService;
        this.cardImportService = cardImportService;
    }

    @GetMapping("/decks/{deckId}/cards")
    public PagedModel<CardResponse> list(
            @CurrentUserId Long userId,
            @PathVariable Long deckId,
            @RequestParam(defaultValue = "") @Size(max = 200) String search,
            @RequestParam(defaultValue = "false") boolean oldestFirst,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
        return new PagedModel<>(cardService.list(userId, deckId, search, oldestFirst, page, size));
    }

    @GetMapping("/decks/{deckId}/cards/sample")
    public List<CardResponse> sample(
            @CurrentUserId Long userId,
            @PathVariable Long deckId,
            @RequestParam @Min(1) @Max(50) int size) {
        return cardService.sample(userId, deckId, size);
    }

    @PostMapping("/decks/{deckId}/cards")
    @ResponseStatus(HttpStatus.CREATED)
    public CardResponse create(
            @CurrentUserId Long userId,
            @PathVariable Long deckId,
            @Valid @RequestBody CardRequest request) {
        return cardService.create(userId, deckId, request);
    }

    @PostMapping("/decks/{deckId}/cards/import")
    public ImportCardsResponse importCards(
            @CurrentUserId Long userId,
            @PathVariable Long deckId,
            @Valid @RequestBody ImportCardsRequest request) {
        return cardImportService.importCards(userId, deckId, request);
    }

    @PutMapping("/cards/{cardId}")
    public CardResponse update(
            @CurrentUserId Long userId,
            @PathVariable Long cardId,
            @Valid @RequestBody CardRequest request) {
        return cardService.update(userId, cardId, request);
    }

    @GetMapping("/cards/flagged")
    public List<CardResponse> flagged(@CurrentUserId Long userId) {
        return cardService.flagged(userId);
    }

    @PutMapping("/cards/{cardId}/flag")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void flag(@CurrentUserId Long userId, @PathVariable Long cardId) {
        cardService.setFlagged(userId, cardId, true);
    }

    @DeleteMapping("/cards/{cardId}/flag")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unflag(@CurrentUserId Long userId, @PathVariable Long cardId) {
        cardService.setFlagged(userId, cardId, false);
    }

    @DeleteMapping("/cards/{cardId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@CurrentUserId Long userId, @PathVariable Long cardId) {
        cardService.delete(userId, cardId);
    }
}
