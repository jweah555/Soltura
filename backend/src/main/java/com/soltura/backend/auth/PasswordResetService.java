package com.soltura.backend.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    private static final Duration LINK_LIFETIME = Duration.ofHours(1);
    private static final int MAX_ACTIVE_LINKS = 3;

    private final SecureRandom random = new SecureRandom();
    private final JdbcClient jdbcClient;
    private final TransactionTemplate transaction;
    private final TaskExecutor taskExecutor;
    private final Mailer mailer;
    private final AuthService authService;
    private final String frontendUrl;

    public PasswordResetService(
            JdbcClient jdbcClient,
            TransactionTemplate transaction,
            TaskExecutor taskExecutor,
            Mailer mailer,
            AuthService authService,
            @Value("${app.frontend-url}") String frontendUrl) {
        this.jdbcClient = jdbcClient;
        this.transaction = transaction;
        this.taskExecutor = taskExecutor;
        this.mailer = mailer;
        this.authService = authService;
        this.frontendUrl = frontendUrl;
    }

    private record Link(String email, String token) {
    }

    private record Account(Long id, String email) {
    }

    public boolean isEnabled() {
        return mailer.isConfigured();
    }

    /** Works in the background so the response never reveals whether the email has an account. */
    public void requestLink(String email) {
        if (!isEnabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Password reset isn't available right now");
        }
        taskExecutor.execute(() -> sendLink(email));
    }

    @Transactional
    public void reset(String token, String password) {
        String tokenHash = hash(token);
        Long userId = jdbcClient.sql("""
                        select user_id from password_reset_tokens
                        where token_hash = ? and expires_at > now()
                        """)
                .param(tokenHash)
                .query(Long.class)
                .optional()
                .orElseThrow(PasswordResetService::invalidLink);
        String passwordHash = authService.hashPassword(password);
        // Only one of two simultaneous requests can delete the token, so a link works once.
        int used = jdbcClient.sql("delete from password_reset_tokens where token_hash = ?").param(tokenHash).update();
        if (used == 0) {
            throw invalidLink();
        }
        jdbcClient.sql("delete from password_reset_tokens where user_id = ?").param(userId).update();
        jdbcClient.sql("update users set password_hash = ? where user_id = ?")
                .param(passwordHash)
                .param(userId)
                .update();
    }

    private void sendLink(String email) {
        Optional<Link> created = transaction.execute(status -> createLink(email));
        created.ifPresent(link -> {
            // The token goes after # so browsers never send it to a server in a page request.
            String url = frontendUrl + "/reset-password#" + link.token();
            try {
                mailer.send(link.email(), "Reset your Soltura password", text(url), html(url));
            } catch (RuntimeException e) {
                log.error("Could not send a password reset email", e);
                jdbcClient.sql("delete from password_reset_tokens where token_hash = ?")
                        .param(hash(link.token()))
                        .update();
            }
        });
    }

    private Optional<Link> createLink(String email) {
        Optional<Account> account = jdbcClient.sql(
                        "select user_id as id, email from users where lower(email) = lower(?) for update")
                .param(email.strip())
                .query(Account.class)
                .optional();
        if (account.isEmpty()) {
            return Optional.empty();
        }
        Long userId = account.get().id();
        jdbcClient.sql("delete from password_reset_tokens where user_id = ? and expires_at <= now()")
                .param(userId)
                .update();
        int active = jdbcClient.sql("select count(*) from password_reset_tokens where user_id = ?")
                .param(userId)
                .query(Integer.class)
                .single();
        if (active >= MAX_ACTIVE_LINKS) {
            return Optional.empty();
        }
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        jdbcClient.sql("insert into password_reset_tokens (token_hash, user_id, expires_at) values (?, ?, ?)")
                .param(hash(token))
                .param(userId)
                .param(OffsetDateTime.now(ZoneOffset.UTC).plus(LINK_LIFETIME))
                .update();
        return Optional.of(new Link(account.get().email(), token));
    }

    private static String text(String url) {
        return """
                Someone asked to reset the password for your Soltura account.

                Choose a new password here:
                %s

                The link works once and expires in 1 hour. If you didn't ask for this, you can ignore this email.
                """.formatted(url);
    }

    private static String html(String url) {
        return """
                <p>Someone asked to reset the password for your Soltura account.</p>
                <p><a href="%s">Choose a new password</a></p>
                <p>The link works once and expires in 1 hour. If you didn't ask for this, you can ignore this email.</p>
                """.formatted(url);
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static ResponseStatusException invalidLink() {
        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "This link has expired or was already used. Ask for a new one.");
    }
}
