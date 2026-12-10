package com.fitness.userservice.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * API documentation. Interactive docs: /swagger-ui.html, OpenAPI spec: /v3/api-docs.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI userServiceOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("FitPulse User Service API")
                        .version("v1")
                        .description("Register users and read their profiles. Errors use RFC 9457 problem details.")
                        .license(new License().name("Source").url("https://github.com/sans-kruti-18/FitPulse")));
    }
}
