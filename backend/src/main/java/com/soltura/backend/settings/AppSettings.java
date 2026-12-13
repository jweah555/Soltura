package com.soltura.backend.settings;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class AppSettings {

    private final JdbcClient jdbcClient;

    public AppSettings(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public boolean signupsEnabled() {
        return jdbcClient.sql("select signups_enabled from app_settings").query(Boolean.class).single();
    }

    public void setSignupsEnabled(boolean enabled) {
        jdbcClient.sql("update app_settings set signups_enabled = ?").param(enabled).update();
    }
}
