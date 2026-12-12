package com.soltura.backend.suggestion;

import com.soltura.backend.auth.CurrentUserId;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/suggested-decks")
public class SuggestedDeckController {

    private final SuggestedDeckService suggestedDeckService;

    public SuggestedDeckController(SuggestedDeckService suggestedDeckService) {
        this.suggestedDeckService = suggestedDeckService;
    }

    @GetMapping
    public List<SuggestedDeckResponse> list(@CurrentUserId Long userId) {
        return suggestedDeckService.list(userId);
    }

    @PostMapping("/{suggestedDeckId}/add")
    public AddedDeckResponse add(@CurrentUserId Long userId, @PathVariable Long suggestedDeckId) {
        return suggestedDeckService.add(userId, suggestedDeckId);
    }
}
