package com.soltura.backend.audio;

import com.soltura.backend.auth.CurrentUserId;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;

@RestController
@RequestMapping("/api/audio")
public class AudioController {

    private final JdbcClient jdbcClient;

    public AudioController(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @GetMapping("/{clipId}")
    public ResponseEntity<byte[]> play(@CurrentUserId Long userId, @PathVariable Long clipId) {
        // Recordings of cards people wrote can be private, so only those with such a card can listen.
        byte[] mp3 = jdbcClient.sql("""
                        select a.mp3 from audio_clips a
                        where a.audio_clip_id = ? and exists (
                            select 1 from cards c join decks d using (deck_id)
                            where d.user_id = ? and d.language_code = a.language_code
                                and (md5(spoken_text(c.front)) = md5(a.spoken_text)
                                    or md5(example_sentence(c.back)) = md5(a.spoken_text)))
                        """)
                .param(clipId)
                .param(userId)
                .query((row, index) -> row.getBytes(1))
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recording not found"));
        // A recording never changes under the same number, so each device downloads it only once.
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("audio/mpeg"))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
                .body(mp3);
    }
}
