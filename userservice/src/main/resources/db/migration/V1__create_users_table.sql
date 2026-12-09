CREATE TABLE users (
    id         VARCHAR(255) NOT NULL PRIMARY KEY,
    email      VARCHAR(255) NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    first_name VARCHAR(255),
    last_name  VARCHAR(255),
    role       VARCHAR(255),
    created_at TIMESTAMP(6),
    updated_at TIMESTAMP(6)
);
