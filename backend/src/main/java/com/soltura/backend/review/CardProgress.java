package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import com.soltura.backend.user.User;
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

import java.time.Duration;
import java.time.Instant;

@Entity
@Table(name = "card_progress")
public class CardProgress {

    public static final Duration LEARN_AHEAD = Duration.ofMinutes(20);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "card_progress_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "card_id", nullable = false, updatable = false)
    private Card card;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private State state = State.LEARNING;

    private Integer step = 0;

    @Column(nullable = false)
    private Double stability;

    @Column(nullable = false)
    private Double difficulty;

    @Column(name = "due_at", nullable = false)
    private Instant dueAt;

    @Column(name = "last_reviewed_at", nullable = false)
    private Instant lastReviewedAt;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(nullable = false)
    private int reps;

    @Column(nullable = false)
    private int lapses;

    protected CardProgress() {
    }

    public CardProgress(User user, Card card) {
        this.user = user;
        this.card = card;
    }

    public void recordReview(
            State state, Integer step, Double stability, Double difficulty, Instant dueAt, Instant reviewedAt) {
        if (this.state == State.REVIEW && state == State.RELEARNING) {
            lapses++;
        }
        if (startedAt == null) {
            startedAt = reviewedAt;
        }
        reps++;
        this.state = state;
        this.step = step;
        this.stability = stability;
        this.difficulty = difficulty;
        this.dueAt = dueAt;
        this.lastReviewedAt = reviewedAt;
    }

    public boolean isDue(Instant now) {
        if (dueAt == null) {
            return true;
        }
        return !dueAt.isAfter(state == State.REVIEW ? now : now.plus(LEARN_AHEAD));
    }

    public void undo(ReviewLog log) {
        if (log.getPreviousState() == State.REVIEW && state == State.RELEARNING) {
            lapses--;
        }
        reps--;
        state = log.getPreviousState();
        step = log.getPreviousStep();
        stability = log.getPreviousStability();
        difficulty = log.getPreviousDifficulty();
        dueAt = log.getPreviousDueAt();
        lastReviewedAt = log.getPreviousReviewedAt();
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

    public State getState() {
        return state;
    }

    public Integer getStep() {
        return step;
    }

    public Double getStability() {
        return stability;
    }

    public Double getDifficulty() {
        return difficulty;
    }

    public Instant getDueAt() {
        return dueAt;
    }

    public Instant getLastReviewedAt() {
        return lastReviewedAt;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public int getReps() {
        return reps;
    }

    public int getLapses() {
        return lapses;
    }
}
