package com.fitness.userservice.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fitness.userservice.dto.RegisterRequest;
import com.fitness.userservice.exception.EmailAlreadyExistsException;
import com.fitness.userservice.model.User;
import com.fitness.userservice.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class UserServiceTest {

    private final UserRepository repository = mock(UserRepository.class);
    private final UserService service = new UserService(repository, new BCryptPasswordEncoder());

    @Test
    void concurrentRegistrationThatHitsTheUniqueConstraintIsReportedAsDuplicate() {
        // Another request saved the same email after our existsByEmail check passed.
        when(repository.existsByEmail("jane@example.com")).thenReturn(false);
        when(repository.saveAndFlush(any(User.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key value violates unique constraint"));

        RegisterRequest request = new RegisterRequest();
        request.setEmail("Jane@Example.com");
        request.setPassword("secret123");

        assertThatThrownBy(() -> service.register(request))
                .isInstanceOf(EmailAlreadyExistsException.class)
                .hasMessageContaining("jane@example.com");
    }
}
