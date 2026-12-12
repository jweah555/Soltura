package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import com.soltura.backend.user.User;
import io.github.openspacedrepetition.Rating;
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

    protected ReviewLog() {
    }

    public ReviewLog(User user, Card card, Rating rating, Integer durationMs, Instant reviewedAt) {
        this.user = user;
        this.card = card;
        this.rating = rating;
        this.durationMs = durationMs;
        this.reviewedAt = reviewedAt;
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
}
