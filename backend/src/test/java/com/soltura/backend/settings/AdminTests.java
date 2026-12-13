package com.soltura.backend.settings;

import com.soltura.backend.auth.TokenService;
import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private AppSettings appSettings;

    @Test
    void adminOpensAndClosesSignUps() throws Exception {
        String admin = tokenFor(true);

        setSignups(admin, "false").andExpect(status().isNoContent());
        options(false);
        register().andExpect(status().isForbidden());

        setSignups(admin, "true").andExpect(status().isNoContent());
        options(true);
        register().andExpect(status().isCreated()).andExpect(jsonPath("$.user.admin").value(false));

        setSignups(admin, "null").andExpect(status().isBadRequest());
    }

    @Test
    void refusesEveryoneElse() throws Exception {
        appSettings.setSignupsEnabled(false);
        setSignups(tokenFor(false), "true").andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/settings").contentType(MediaType.APPLICATION_JSON)
                .content("{\"signupsEnabled\": true}")).andExpect(status().isUnauthorized());
        assertFalse(appSettings.signupsEnabled());
    }

    @Test
    void signingUpCannotMakeAnAdmin() throws Exception {
        appSettings.setSignupsEnabled(true);
        String email = "test-" + UUID.randomUUID() + "@example.com";
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                {"email": "%s", "password": "new-password", "firstName": "A", "lastName": "B", "admin": true}
                """.formatted(email)));
        assertTrue(userRepository.findByEmail(email).filter(User::isAdmin).isEmpty());
    }

    private String tokenFor(boolean admin) {
        User user = new User("test-" + UUID.randomUUID() + "@example.com", "unused", "Test", "User", null);
        user.setAdmin(admin);
        return tokenService.createToken(userRepository.saveAndFlush(user));
    }

    private ResultActions setSignups(String token, String value) throws Exception {
        return mockMvc.perform(put("/api/admin/settings").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"signupsEnabled\": " + value + "}"));
    }

    private void options(boolean signupsEnabled) throws Exception {
        mockMvc.perform(get("/api/auth/options")).andExpect(status().isOk())
                .andExpect(jsonPath("$.signupsEnabled").value(signupsEnabled));
    }

    private ResultActions register() throws Exception {
        return mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                {"email": "test-%s@example.com", "password": "new-password", "firstName": "Test", "lastName": "User"}
                """.formatted(UUID.randomUUID())));
    }
}
