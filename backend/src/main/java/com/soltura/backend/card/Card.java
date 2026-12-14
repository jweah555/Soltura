package com.soltura.backend.card;

import com.soltura.backend.deck.Deck;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Formula;

import java.time.Instant;

@Entity
@Table(name = "cards")
public class Card {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "card_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "deck_id", nullable = false, updatable = false)
    private Deck deck;

    @Column(nullable = false, length = 2000)
    private String front;

    @Column(nullable = false, length = 2000)
    private String back;

    @Formula("""
            (select a.audio_clip_id from audio_clips a join decks d on d.language_code = a.language_code
            where d.deck_id = deck_id and a.spoken_text = spoken_text(front))
            """)
    private Long audioId;

    @Formula("""
            (select a.audio_clip_id from audio_clips a join decks d on d.language_code = a.language_code
            where d.deck_id = deck_id and a.spoken_text = example_sentence(back))
            """)
    private Long sentenceAudioId;

    @Column(name = "flagged_at")
    private Instant flaggedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Card() {
    }

    public Card(Deck deck, String front, String back) {
        this.deck = deck;
        this.front = front;
        this.back = back;
    }

    public Long getId() {
        return id;
    }

    public Deck getDeck() {
        return deck;
    }

    public String getFront() {
        return front;
    }

    public void setFront(String front) {
        this.front = front;
    }

    public String getBack() {
        return back;
    }

    public void setBack(String back) {
        this.back = back;
    }

    /** The recording of the front, or null if there is none. Only up to date when the card was just loaded. */
    public Long getAudioId() {
        return audioId;
    }

    /** The recording of the example sentence on the back, or null if there is none. */
    public Long getSentenceAudioId() {
        return sentenceAudioId;
    }

    public Instant getFlaggedAt() {
        return flaggedAt;
    }

    public void setFlaggedAt(Instant flaggedAt) {
        this.flaggedAt = flaggedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
