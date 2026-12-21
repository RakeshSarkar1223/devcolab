package com.devcolab.user.controller;

import com.devcolab.user.dto.UserRequest;
import com.devcolab.user.model.User;
import com.devcolab.user.service.UserService;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final RestClient restClient = RestClient.create();

    @Value("${auth.service.url:http://localhost:8081}")
    private String authServiceUrl;

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AuthMeResponse(Long id, String email) {}

    private String requireAuthenticatedEmail(HttpServletRequest request) {
        String cookieHeader = request.getHeader(HttpHeaders.COOKIE);
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);

        if ((cookieHeader == null || cookieHeader.isBlank()) && (authHeader == null || authHeader.isBlank())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }

        try {
            RestClient.RequestHeadersSpec<?> spec = restClient.get()
                    .uri(authServiceUrl + "/api/auth/me");
            if (cookieHeader != null && !cookieHeader.isBlank()) {
                spec = spec.header(HttpHeaders.COOKIE, cookieHeader);
            }
            if (authHeader != null && !authHeader.isBlank()) {
                spec = spec.header(HttpHeaders.AUTHORIZATION, authHeader);
            }

            AuthMeResponse me = spec.retrieve().body(AuthMeResponse.class);
            if (me == null || me.email() == null || me.email().isBlank()) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
            }
            return me.email();
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode() == HttpStatus.UNAUTHORIZED || ex.getStatusCode() == HttpStatus.FORBIDDEN) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired session");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to verify authentication with Auth Service");
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Auth Service unavailable");
        }
    }

    private void requireOwner(String authenticatedEmail, String targetEmail) {
        if (targetEmail == null || !authenticatedEmail.equalsIgnoreCase(targetEmail)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only access or modify your own profile");
        }
    }

    @GetMapping("/hello")
    public ResponseEntity<String> hello() {
        return ResponseEntity.ok("Hello from user");
    }

    @PostMapping
    public ResponseEntity<User> createUser(@Valid @RequestBody UserRequest request, HttpServletRequest httpRequest) {
        String authenticatedEmail = requireAuthenticatedEmail(httpRequest);
        requireOwner(authenticatedEmail, request.getEmail());
        User created = userService.createUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/me")
    public ResponseEntity<User> getCurrentUserProfile(HttpServletRequest httpRequest) {
        String authenticatedEmail = requireAuthenticatedEmail(httpRequest);
        return ResponseEntity.ok(userService.getUserByEmail(authenticatedEmail));
    }

    @GetMapping("/{id}")
    public ResponseEntity<User> getUserById(@PathVariable Long id, HttpServletRequest httpRequest) {
        String authenticatedEmail = requireAuthenticatedEmail(httpRequest);
        User user = userService.getUserById(id);
        requireOwner(authenticatedEmail, user.getEmail());
        return ResponseEntity.ok(user);
    }

    @GetMapping("/email/{email}")
    public ResponseEntity<User> getUserByEmail(@PathVariable String email, HttpServletRequest httpRequest) {
        String authenticatedEmail = requireAuthenticatedEmail(httpRequest);
        String decodedEmail = URLDecoder.decode(email, StandardCharsets.UTF_8);
        requireOwner(authenticatedEmail, decodedEmail);
        return ResponseEntity.ok(userService.getUserByEmail(decodedEmail));
    }

    @PutMapping("/{id}")
    public ResponseEntity<User> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody UserRequest request,
            HttpServletRequest httpRequest
    ) {
        String authenticatedEmail = requireAuthenticatedEmail(httpRequest);
        User existing = userService.getUserById(id);
        requireOwner(authenticatedEmail, existing.getEmail());
        requireOwner(authenticatedEmail, request.getEmail());
        return ResponseEntity.ok(userService.updateUser(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id, HttpServletRequest httpRequest) {
        String authenticatedEmail = requireAuthenticatedEmail(httpRequest);
        User existing = userService.getUserById(id);
        requireOwner(authenticatedEmail, existing.getEmail());
        userService.deleteUser(id);
        return ResponseEntity.noContent().build();
    }
}
