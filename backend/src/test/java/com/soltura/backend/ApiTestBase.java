package com.soltura.backend;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.auth.TokenService;
import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

// No key, so tests never use the Speechify allowance.
@SpringBootTest(properties = "SPEECHIFY_API_KEY=")
@AutoConfigureMockMvc
@Transactional
public abstract class ApiTestBase {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TokenService tokenService;

    @Autowired
    protected EntityManager entityManager;

    protected String newUserToken() {
        String email = "test-" + UUID.randomUUID() + "@example.com";
        return tokenService.createToken(userRepository.saveAndFlush(new User(email, "unused", "Test", "User", null)));
    }

    protected ResultActions send(HttpMethod method, String path, String token, String body) throws Exception {
        entityManager.flush();
        entityManager.clear();
        MockHttpServletRequestBuilder request = MockMvcRequestBuilders.request(method, path)
                .header("Authorization", "Bearer " + token);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(request);
    }

    protected int idOf(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
    }
}
