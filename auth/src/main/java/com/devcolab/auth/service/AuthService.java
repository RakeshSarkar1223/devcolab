package com.devcolab.auth.service;

import com.devcolab.auth.dto.*;
import com.devcolab.auth.event.UserCreatedEvent;
import com.devcolab.auth.kafka.KafkaProducerService;
import com.devcolab.auth.model.User;
import com.devcolab.auth.repository.UserRepository;
import com.devcolab.auth.utils.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final KafkaProducerService kafkaProducerService;
    private final PasswordResetTokenService passwordResetTokenService;
    private final EmailService emailService;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${app.password-reset.expiration-minutes}")
    private Long expirationMinutes;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("Email already exists: " + request.getEmail());
        }

        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .verified(false)
                .build();

        User savedUser = userRepository.save(user);

        String token = jwtUtil.generateToken(savedUser.getEmail(), savedUser.getId(), savedUser.isVerified());
        UserCreatedEvent userCreatedEvent = new UserCreatedEvent(savedUser.getEmail());
        kafkaProducerService.publishUserCreated(userCreatedEvent);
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

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        String token = jwtUtil.generateToken(user.getEmail(), user.getId(), user.isVerified());

        return AuthResponse.builder()
                .token(token)
                .type("Bearer")
                .id(user.getId())
                .email(user.getEmail())
                .verified(user.isVerified())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .build();
    }

    public UserResponse getCurrentUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + email));
        return UserResponse.fromUser(user);
    }

    public Long getUserId(String token){
        try {
            return jwtUtil.extractId(token);
        } catch (Exception e) {
            return null;
        }
    }


    public void forgotPassword(ForgotPasswordRequest request) {
        String email = request.getEmail().trim().toLowerCase();

        // Return silently if user doesn't exist to prevent email enumeration
        if (userRepository.findByEmail(email).isEmpty()) {
            return;
        }

        Optional<String> token = passwordResetTokenService.createToken(email);
        if (token.isEmpty()) {
            return;
        }

        String resetLink = frontendUrl + "/reset-password?token=" + token.get();
        emailService.sendPasswordResetEmail(email, resetLink, expirationMinutes);
    }


    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String email = passwordResetTokenService.consumeToken(request.getToken())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired reset token"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired reset token"));

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }
}
