package com.soltura.backend.auth;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.settings.AppSettings;
import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AuthControllerTests {

    private static final String PASSWORD = "correct-horse";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    private final String email = "test-" + UUID.randomUUID() + "@example.com";

    @Autowired
    private AppSettings appSettings;

    @BeforeEach
    void allowSignUps() {
        appSettings.setSignupsEnabled(true);
    }

    @Test
    void registersUserWithHashedPassword() throws Exception {
        register(email, PASSWORD)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.user.firstName").value("Ana María"))
                .andExpect(jsonPath("$.user.lastName").value("López"))
                .andExpect(jsonPath("$.user.displayName").value("Ana María López"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());

        User user = userRepository.findByEmail(email).orElseThrow();
        assertTrue(user.getPasswordHash().startsWith("$2"));
    }

    @Test
    void rejectsDuplicateEmailInDifferentCase() throws Exception {
        register(email, PASSWORD).andExpect(status().isCreated());
        register(email.toUpperCase(), PASSWORD).andExpect(status().isConflict());
    }

    @Test
    void reportsInvalidFields() throws Exception {
        register("not-an-email", "short")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").isNotEmpty())
                .andExpect(jsonPath("$.errors.password").isNotEmpty());
    }

    @Test
    void rejectsPasswordOverBcryptByteLimit() throws Exception {
        register(email, "é".repeat(40)).andExpect(status().isBadRequest());
    }

    @Test
    void logsInAndUsesToken() throws Exception {
        register(email, PASSWORD).andExpect(status().isCreated());
        String body = login(email.toUpperCase(), PASSWORD)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");

        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void rejectsWrongPasswordAndUnknownEmail() throws Exception {
        register(email, PASSWORD).andExpect(status().isCreated());
        login(email, "wrong-password").andExpect(status().isUnauthorized());
        login(email, "x".repeat(100)).andExpect(status().isUnauthorized());
        login("missing-" + email, PASSWORD).andExpect(status().isUnauthorized());
    }

    @Test
    void protectsEndpointsWithoutValidToken() throws Exception {
        mockMvc.perform(get("/api/health")).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer invalid"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void allowsOnlyConfiguredOrigins() throws Exception {
        mockMvc.perform(options("/api/decks")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PUT")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
        mockMvc.perform(options("/api/decks")
                        .header("Origin", "https://other.example")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }

    private ResultActions register(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email": "%s", "password": "%s", "firstName": " Ana María ", "lastName": "López", "nativeLanguage": "en"}
                        """.formatted(email, password)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email": "%s", "password": "%s"}
                        """.formatted(email, password)));
    }
}
