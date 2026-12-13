package com.soltura.backend.audio;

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
    public ResponseEntity<byte[]> play(@PathVariable Long clipId) {
        byte[] mp3 = jdbcClient.sql("select mp3 from audio_clips where audio_clip_id = ?")
                .param(clipId)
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
