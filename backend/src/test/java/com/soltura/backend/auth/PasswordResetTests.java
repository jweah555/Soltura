package com.soltura.backend.auth;

import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {"app.signups-enabled=false", "app.frontend-url=https://app.example"})
@AutoConfigureMockMvc
@Transactional
class PasswordResetTests {

    private static final String LINK = "https://app.example/reset-password#";

    @TestConfiguration
    static class SameThread {

        @Bean
        TaskExecutor taskExecutor() {
            return new SyncTaskExecutor();
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcClient jdbcClient;

    @MockitoBean
    private Mailer mailer;

    private final String email = "test-" + UUID.randomUUID() + "@example.com";

    @BeforeEach
    void createUser() {
        when(mailer.isConfigured()).thenReturn(true);
        userRepository.saveAndFlush(new User(email, passwordEncoder.encode("old-password"), "Test", "User", null));
    }

    @Test
    void refusesSignUpsWhenTurnedOff() throws Exception {
        mockMvc.perform(get("/api/auth/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.signupsEnabled").value(false))
                .andExpect(jsonPath("$.passwordResetEnabled").value(true));
        String newEmail = "new-" + email;
        send("register", """
                {"email": "%s", "password": "new-password", "firstName": "Test", "lastName": "User"}
                """.formatted(newEmail)).andExpect(status().isForbidden());
        assertTrue(userRepository.findByEmail(newEmail).isEmpty());
        login("old-password").andExpect(status().isOk());
    }

    @Test
    void resetsPasswordOnce() throws Exception {
        forgot(email.toUpperCase()).andExpect(status().isNoContent());
        forgot(email).andExpect(status().isNoContent());
        ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
        verify(mailer, times(2)).send(eq(email), anyString(), text.capture(), anyString());
        String first = tokenIn(text.getAllValues().get(0));
        String second = tokenIn(text.getAllValues().get(1));

        reset(first, "short").andExpect(status().isBadRequest());
        reset(first, "é".repeat(40)).andExpect(status().isBadRequest());
        reset(first, "new-password").andExpect(status().isNoContent());
        reset(first, "other-password").andExpect(status().isBadRequest());
        reset(second, "other-password").andExpect(status().isBadRequest());

        userRepository.flush();
        assertTrue(passwordEncoder.matches("new-password", jdbcClient
                .sql("select password_hash from users where email = ?").param(email).query(String.class).single()));
    }

    @Test
    void rejectsExpiredAndUnknownLinks() throws Exception {
        forgot(email);
        ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
        verify(mailer, atLeastOnce()).send(any(), any(), text.capture(), any());
        jdbcClient.sql("""
                update password_reset_tokens set expires_at = now() - interval '1 minute'
                where user_id = (select user_id from users where email = ?)
                """).param(email).update();
        reset(tokenIn(text.getValue()), "new-password").andExpect(status().isBadRequest());
        reset("unknown", "new-password").andExpect(status().isBadRequest());
    }

    @Test
    void answersTheSameForUnknownEmail() throws Exception {
        forgot("missing-" + email).andExpect(status().isNoContent());
        verify(mailer, never()).send(any(), any(), any(), any());
    }

    @Test
    void limitsEmailsPerAccount() throws Exception {
        for (int i = 0; i < 5; i++) {
            forgot(email).andExpect(status().isNoContent());
        }
        verify(mailer, times(3)).send(any(), any(), any(), any());
    }

    @Test
    void failedEmailsDoNotCountTowardsTheLimit() throws Exception {
        doThrow(new IllegalStateException("test failure")).when(mailer).send(any(), any(), any(), any());
        for (int i = 0; i < 4; i++) {
            forgot(email).andExpect(status().isNoContent());
        }
        verify(mailer, times(4)).send(any(), any(), any(), any());
    }

    @Test
    void saysSoWhenEmailIsNotSetUp() throws Exception {
        when(mailer.isConfigured()).thenReturn(false);
        forgot(email).andExpect(status().isServiceUnavailable());
    }

    private static String tokenIn(String text) {
        int start = text.indexOf(LINK) + LINK.length();
        return text.substring(start, text.indexOf('\n', start));
    }

    private ResultActions forgot(String email) throws Exception {
        return send("forgot-password", "{\"email\": \"%s\"}".formatted(email));
    }

    private ResultActions reset(String token, String password) throws Exception {
        return send("reset-password", "{\"token\": \"%s\", \"password\": \"%s\"}".formatted(token, password));
    }

    private ResultActions login(String password) throws Exception {
        return send("login", "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, password));
    }

    private ResultActions send(String path, String body) throws Exception {
        return mockMvc.perform(post("/api/auth/" + path).contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
