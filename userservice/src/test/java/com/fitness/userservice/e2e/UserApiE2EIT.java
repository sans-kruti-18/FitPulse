package com.fitness.userservice.e2e;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.RestClient;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * End-to-end tests: the full application on a random port, called over real HTTP,
 * backed by a real PostgreSQL in Docker with the Flyway migrations applied.
 * Run with {@code ./mvnw verify} (needs Docker).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class UserApiE2EIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine");

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private RestClient client;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("DELETE FROM users");
        client = RestClient.builder()
                .baseUrl("http://localhost:" + port)
                // Return every response as-is so tests can assert on 4xx statuses.
                .defaultStatusHandler(HttpStatusCode::isError, (request, response) -> {})
                .build();
    }

    @Test
    void registerThenFetchProfile() {
        ResponseEntity<Map> registered = register("Jane@Example.com", "secret123");

        assertThat(registered.getStatusCode().value()).isEqualTo(200);
        @SuppressWarnings("unchecked")
        Map<String, Object> body = registered.getBody();
        assertThat(body)
                .containsEntry("email", "jane@example.com")
                .containsEntry("firstName", "Jane")
                .doesNotContainKey("password");
        assertThat(body.get("id")).isNotNull();
        assertThat(body.get("createdAt")).isNotNull();

        ResponseEntity<Map> profile =
                client.get().uri("/api/users/{id}", body.get("id")).retrieve().toEntity(Map.class);

        assertThat(profile.getStatusCode().value()).isEqualTo(200);
        assertThat(profile.getBody()).containsEntry("id", body.get("id")).containsEntry("email", "jane@example.com");
    }

    @Test
    void passwordIsStoredHashedInPostgres() {
        register("jane@example.com", "secret123");

        String stored = jdbcTemplate.queryForObject(
                "SELECT password FROM users WHERE email = ?", String.class, "jane@example.com");
        assertThat(stored).isNotEqualTo("secret123").startsWith("$2");
    }

    @Test
    void duplicateEmailInAnyCaseIsRejectedWithConflict() {
        assertThat(register("jane@example.com", "secret123").getStatusCode().value())
                .isEqualTo(200);

        assertThat(register("jane@example.com", "other456").getStatusCode().value())
                .isEqualTo(409);
        assertThat(register("JANE@EXAMPLE.COM", "other456").getStatusCode().value())
                .isEqualTo(409);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void unknownUserReturnsNotFound() {
        ResponseEntity<Map> response =
                client.get().uri("/api/users/{id}", "does-not-exist").retrieve().toEntity(Map.class);

        assertThat(response.getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void invalidRegistrationIsRejectedWithBadRequest() {
        assertThat(register("not-an-email", "secret123").getStatusCode().value())
                .isEqualTo(400);
        assertThat(register("jane@example.com", "123").getStatusCode().value()).isEqualTo(400);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users", Integer.class))
                .isZero();
    }

    private ResponseEntity<Map> register(String email, String password) {
        return client.post()
                .uri("/api/users/register")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("email", email, "password", password, "firstName", "Jane", "lastName", "Doe"))
                .retrieve()
                .toEntity(Map.class);
    }
}
