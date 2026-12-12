package com.soltura.backend.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Sends email through Brevo's web API, because Render's free plan blocks SMTP. */
@Component
public class Mailer {

    private final RestClient restClient;
    private final String apiKey;
    private final String from;

    public Mailer(@Value("${app.mail.brevo-api-key}") String apiKey, @Value("${app.mail.from}") String from) {
        this.apiKey = apiKey.strip();
        this.from = from.strip();
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(10));
        requestFactory.setReadTimeout(Duration.ofSeconds(20));
        this.restClient = RestClient.builder()
                .baseUrl("https://api.brevo.com/v3")
                .requestFactory(requestFactory)
                .build();
    }

    public boolean isConfigured() {
        return !apiKey.isEmpty() && !from.isEmpty();
    }

    public void send(String to, String subject, String text, String html) {
        restClient.post()
                .uri("/smtp/email")
                .header("api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "sender", Map.of("name", "Soltura", "email", from),
                        "to", List.of(Map.of("email", to)),
                        "subject", subject,
                        "textContent", text,
                        "htmlContent", html))
                .retrieve()
                .toBodilessEntity();
    }
}
