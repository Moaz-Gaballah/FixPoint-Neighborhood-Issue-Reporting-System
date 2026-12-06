package com.example.backend.contact.service;

import com.example.backend.common.service.InputSanitizer;

import com.example.backend.contact.dto.ContactRequest;
import com.example.backend.contact.dto.ContactSubmissionResponse;
import com.example.backend.common.exception.ApiException;
import com.example.backend.contact.model.ContactSubmission;
import com.example.backend.user.model.User;
import com.example.backend.contact.repository.ContactSubmissionRepository;
import com.example.backend.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class ContactService {

    private static final Logger log = LoggerFactory.getLogger(ContactService.class);

    private final ContactSubmissionRepository repository;
    private final UserRepository userRepository;
    private final InputSanitizer sanitizer;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String adminEmail;
    private final String mailFrom;

    public ContactService(
            ContactSubmissionRepository repository,
            UserRepository userRepository,
            InputSanitizer sanitizer,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${fixpoint.admin.email:}") String adminEmail,
            @Value("${fixpoint.mail-from:noreply@fixpoint.local}") String mailFrom) {
        this.repository = repository;
        this.userRepository = userRepository;
        this.sanitizer = sanitizer;
        this.mailSenderProvider = mailSenderProvider;
        this.adminEmail = adminEmail;
        this.mailFrom = mailFrom;
    }

    /**
     * Submit.
     * @param request the request
     * @param clientIp the client ip
     */
    @Transactional
    public void submit(ContactRequest request, String clientIp) {
        // Honeypot check: bots filling hidden 'website' field are silently ignored.
        if (request.website() != null && !request.website().isBlank()) {
            log.info("Honeypot triggered on contact submission from IP {}", clientIp);
            return;
        }

        ContactSubmission submission = new ContactSubmission();
        submission.setName(sanitizer.sanitizeText(request.name()));
        submission.setEmail(request.email().trim().toLowerCase());
        submission.setSubject(sanitizer.sanitizeText(request.subject()));
        submission.setMessage(sanitizer.sanitizeText(request.message()));
        submission.setIpAddress(clientIp);
        repository.save(submission);

        notifyAdmin(submission);
    }

    /**
     * List submissions.
     * @param handled the handled
     * @param pageable the pageable
     * @return the list submissions result
     */
    public Page<ContactSubmissionResponse> listSubmissions(Boolean handled, Pageable pageable) {
        Page<ContactSubmission> page = (handled == null)
                ? repository.findAllByOrderByCreatedAtDesc(pageable)
                : repository.findByHandledOrderByCreatedAtDesc(handled, pageable);
        return page.map(ContactSubmissionResponse::from);
    }

    /**
     * Mark handled.
     * @param submissionId the submission id
     * @param adminUserId the admin user id
     * @return the mark handled result
     */
    @Transactional
    public ContactSubmissionResponse markHandled(Long submissionId, Long adminUserId) {
        ContactSubmission submission = repository.findById(submissionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Contact submission not found."));
        User admin = userRepository.findById(adminUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Admin user not found."));
        submission.setHandled(true);
        submission.setHandledAt(Instant.now());
        submission.setHandledBy(admin);
        return ContactSubmissionResponse.from(repository.save(submission));
    }

    private void notifyAdmin(ContactSubmission submission) {
        if (adminEmail == null || adminEmail.isBlank()) {
            return;
        }
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            return;
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(mailFrom);
            msg.setTo(adminEmail);
            msg.setSubject("[Fixpoint Contact] " + submission.getSubject());
            msg.setText("New contact submission #" + submission.getId()
                    + "\nFrom: " + submission.getName() + " <" + submission.getEmail() + ">"
                    + "\n\n" + submission.getMessage());
            mailSender.send(msg);
        } catch (MailException ex) {
            log.warn("Failed to send admin contact notification email: {}", ex.getMessage());
        }
    }
}
