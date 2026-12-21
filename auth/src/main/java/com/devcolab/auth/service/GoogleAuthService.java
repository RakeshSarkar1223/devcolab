package com.devcolab.auth.service;

import com.devcolab.auth.dto.AuthResponse;
import com.devcolab.auth.event.UserCreatedEvent;
import com.devcolab.auth.kafka.KafkaProducerService;
import com.devcolab.auth.model.User;
import com.devcolab.auth.repository.UserRepository;
import com.devcolab.auth.utils.JwtUtil;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class GoogleAuthService {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;
    private final KafkaProducerService kafkaProducerService;
    private final PasswordEncoder passwordEncoder;

    @Value("${google.client.id}")
    private String googleClientId;

    public GoogleIdToken.Payload verifyToken(String idTokenString) throws Exception {
        GoogleIdTokenVerifier verifier = new GoogleIdTokenVerifier.Builder(
                new NetHttpTransport(), new GsonFactory())
                .setAudience(Collections.singletonList(googleClientId))
                .build();

        GoogleIdToken idToken = verifier.verify(idTokenString);
        if (idToken != null) {
            return idToken.getPayload();
        }
        throw new IllegalArgumentException("Invalid Google ID token");
    }

    public AuthResponse googleRegister(GoogleIdToken.Payload payload){
        String email = payload.getEmail();
        String name = (String) payload.get("name");
        String avatarUrl = (String) payload.get("picture");

        User savedUser;

        if(!userRepository.existsByEmail(email)){
            User user = User.builder().email(email)
                    .password(passwordEncoder.encode(UUID.randomUUID().toString()))
                    .verified(true)
                    .build();

            savedUser = userRepository.save(user);
            UserCreatedEvent event = new UserCreatedEvent(email, name, avatarUrl);
            kafkaProducerService.publishUserCreated(event);
        }
        else
            savedUser = userRepository.findByEmail(email).orElseThrow(
                    () -> new RuntimeException("User not found")
            );


        String token = jwtUtil.generateToken(savedUser.getEmail(), savedUser.getId(), savedUser.isVerified());

        return AuthResponse.builder()
                .token(token)
                .type("Bearer")
                .id(savedUser.getId())
                .email(savedUser.getEmail())
                .verified(savedUser.isVerified())
                .createdAt(savedUser.getCreatedAt())
                .updatedAt(savedUser.getUpdatedAt())
                .build();

    }
}
