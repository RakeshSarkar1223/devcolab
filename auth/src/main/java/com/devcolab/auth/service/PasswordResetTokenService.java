package com.devcolab.auth.service;


import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class PasswordResetTokenService {
    private static final String TOKEN_PREFIX = "pwd-reset:token:";
    private static final String USER_PREFIX = "pwd-reset:user:";
    private static final String COOLDOWN_PREFIX = "pwd-reset:cooldown:";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final StringRedisTemplate redisTemplate;

    @Value("${app.password-reset.expiration-minutes:15}")
    private long expirationMinutes;

    @Value("${app.password-reset.cooldown-seconds:60}")
    private long cooldownSeconds;

    public Optional<String> createToken(String email) {
        Boolean acquired = redisTemplate.opsForValue()
                .setIfAbsent(COOLDOWN_PREFIX + email, "1", Duration.ofSeconds(cooldownSeconds));
        if (!Boolean.TRUE.equals(acquired)) {
            return Optional.empty();
        }

        // Invalidate any previous unused token for this user
        String previousHash = redisTemplate.opsForValue().get(USER_PREFIX + email);
        if (previousHash != null) {
            redisTemplate.delete(TOKEN_PREFIX + previousHash);
        }

        String rawToken = generateRawToken();
        String tokenHash = sha256(rawToken);
        Duration ttl = Duration.ofMinutes(expirationMinutes);

        redisTemplate.opsForValue().set(TOKEN_PREFIX + tokenHash, email, ttl);
        redisTemplate.opsForValue().set(USER_PREFIX + email, tokenHash, ttl);

        return Optional.of(rawToken);
    }


    public Optional<String> consumeToken(String rawToken){
        String hashToken = sha256(rawToken);
        String email = redisTemplate.opsForValue().getAndDelete(TOKEN_PREFIX + hashToken);
        if(email != null){
            redisTemplate.delete(USER_PREFIX + email);
        }
        return Optional.ofNullable(email);
    }

    private String generateRawToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

}
