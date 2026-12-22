package com.devcolab.auth.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender javaMailSender;

    @Value("${spring.mail.username}")
    private String fromEmail;

    public void sendPasswordResetEmail(String toEmail, String resetLink, long expiryMinutes) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromEmail);
        message.setTo(toEmail);
        message.setSubject("DevColab - Reset Your Password");
        message.setText("""
                You requested a password reset for your DevColab account.
                
                Click the link below to set a new password (valid for %d minutes):
                %s
                
                If you did not request this, you can safely ignore this email.
                """.formatted(expiryMinutes, resetLink));
        javaMailSender.send(message);
    }
}
