package com.soltura.backend.offline;

import com.soltura.backend.auth.CurrentUserId;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/offline")
public class OfflineController {

    private final OfflineService offlineService;

    public OfflineController(OfflineService offlineService) {
        this.offlineService = offlineService;
    }

    @GetMapping("/decks/{deckId}/cards")
    public List<OfflineCardResponse> cards(@CurrentUserId Long userId, @PathVariable Long deckId) {
        return offlineService.cards(userId, deckId);
    }

    @GetMapping("/checkout")
    public ResponseEntity<OfflineCheckoutResponse> current(@CurrentUserId Long userId) {
        return offlineService.current(userId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/checkout")
    public OfflineCheckoutResponse start(
            @CurrentUserId Long userId, @Valid @RequestBody StartCheckoutRequest request) {
        return offlineService.start(userId, request);
    }

    @PostMapping("/checkout/{checkoutId}/finish")
    public FinishCheckoutResponse finish(
            @CurrentUserId Long userId,
            @PathVariable UUID checkoutId,
            @Valid @RequestBody FinishCheckoutRequest request) {
        return offlineService.finish(userId, checkoutId, request);
    }

    @DeleteMapping("/checkout/{checkoutId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unlock(@CurrentUserId Long userId, @PathVariable UUID checkoutId) {
        offlineService.unlock(userId, checkoutId);
    }
}
