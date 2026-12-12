package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import com.soltura.backend.user.User;
import io.github.openspacedrepetition.Rating;
import io.github.openspacedrepetition.State;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "review_logs")
public class ReviewLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "review_log_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "card_id")
    private Card card;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 5)
    private Rating rating;

    @Column(name = "duration_ms", updatable = false)
    private Integer durationMs;

    @Column(name = "reviewed_at", nullable = false, updatable = false)
    private Instant reviewedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_state", updatable = false, length = 10)
    private State previousState;

    @Column(name = "previous_step", updatable = false)
    private Integer previousStep;

    @Column(name = "previous_stability", updatable = false)
    private Double previousStability;

    @Column(name = "previous_difficulty", updatable = false)
    private Double previousDifficulty;

    @Column(name = "previous_due_at", updatable = false)
    private Instant previousDueAt;

    @Column(name = "previous_reviewed_at", updatable = false)
    private Instant previousReviewedAt;

    protected ReviewLog() {
    }

    public ReviewLog(CardProgress before, Rating rating, Integer durationMs, Instant reviewedAt) {
        this.user = before.getUser();
        this.card = before.getCard();
        this.rating = rating;
        this.durationMs = durationMs;
        this.reviewedAt = reviewedAt;
        if (before.getReps() > 0) {
            this.previousState = before.getState();
            this.previousStep = before.getStep();
            this.previousStability = before.getStability();
            this.previousDifficulty = before.getDifficulty();
            this.previousDueAt = before.getDueAt();
            this.previousReviewedAt = before.getLastReviewedAt();
        }
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public Card getCard() {
        return card;
    }

    public Rating getRating() {
        return rating;
    }

    public Integer getDurationMs() {
        return durationMs;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public State getPreviousState() {
        return previousState;
    }

    public Integer getPreviousStep() {
        return previousStep;
    }

    public Double getPreviousStability() {
        return previousStability;
    }

    public Double getPreviousDifficulty() {
        return previousDifficulty;
    }

    public Instant getPreviousDueAt() {
        return previousDueAt;
    }

    public Instant getPreviousReviewedAt() {
        return previousReviewedAt;
    }
}
