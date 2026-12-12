package com.soltura.backend.review;

import com.soltura.backend.auth.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/decks/{deckId}/review-queue")
    public ReviewQueueResponse queue(
            @CurrentUserId Long userId,
            @PathVariable Long deckId,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit,
            @RequestParam(defaultValue = "UTC") String zone) {
        return reviewService.queue(userId, deckId, limit, zone);
    }

    @PostMapping("/cards/{cardId}/reviews")
    public ReviewResponse review(
            @CurrentUserId Long userId,
            @PathVariable Long cardId,
            @Valid @RequestBody ReviewRequest request) {
        return reviewService.review(userId, cardId, request);
    }

    @DeleteMapping("/reviews/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void undo(@CurrentUserId Long userId, @PathVariable Long reviewId) {
        reviewService.undo(userId, reviewId);
    }
}
