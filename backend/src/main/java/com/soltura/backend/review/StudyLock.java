package com.soltura.backend.review;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class StudyLock {

    private final JdbcClient jdbcClient;

    public StudyLock(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public void requireOnlineStudy(Long userId) {
        jdbcClient.sql("select user_id from users where user_id = ? for share")
                .param(userId)
                .query(Long.class)
                .optional();
        jdbcClient.sql("select device_name from offline_checkouts where user_id = ? and ended_at is null")
                .param(userId)
                .query(String.class)
                .optional()
                .ifPresent(deviceName -> {
                    throw new ResponseStatusException(
                            HttpStatus.LOCKED, "You’re studying offline on your " + deviceName + ".");
                });
    }

    public void holdExclusively(Long userId) {
        jdbcClient.sql("select user_id from users where user_id = ? for update")
                .param(userId)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
