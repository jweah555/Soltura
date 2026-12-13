package com.soltura.backend.auth;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.Console;
import java.util.Arrays;
import java.util.Set;

/** Started by create-admin.sh. Asks for the login details in the terminal, so the password is never written down. */
@Component
@ConditionalOnProperty("app.create-admin")
class CreateAdminRunner implements ApplicationRunner {

    private final AuthService authService;
    private final Validator validator;
    private final ConfigurableApplicationContext context;

    CreateAdminRunner(AuthService authService, Validator validator, ConfigurableApplicationContext context) {
        this.authService = authService;
        this.validator = validator;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        Console console = System.console();
        int status = console != null && create(console) ? 0 : 1;
        if (console == null) {
            System.err.println("Run this in a terminal window, so you can type the password.");
        }
        System.exit(SpringApplication.exit(context, () -> status));
    }

    private boolean create(Console console) {
        String email = console.readLine("Admin email: ");
        char[] password = console.readPassword("Admin password (hidden while you type): ");
        char[] repeated = console.readPassword("Same password again: ");
        if (email == null || password == null || !Arrays.equals(password, repeated)) {
            console.printf("The passwords don't match. Nothing was created.%n");
            return false;
        }
        var request = new RegisterRequest(email.strip(), new String(password), "Admin", "Account", null);
        Set<ConstraintViolation<RegisterRequest>> problems = validator.validate(request);
        if (!problems.isEmpty()) {
            problems.forEach(problem -> console.printf("%s %s%n", problem.getPropertyPath(), problem.getMessage()));
            return false;
        }
        try {
            authService.createAdmin(request);
        } catch (ResponseStatusException e) {
            console.printf("%s. Nothing was created.%n", e.getReason());
            return false;
        }
        console.printf("Admin account created. You can log in to Soltura with it now.%n");
        return true;
    }
}
