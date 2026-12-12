-- Accounts made before this keep only display_name, so both columns can be empty.
ALTER TABLE users
    ADD COLUMN first_name VARCHAR(50),
    ADD COLUMN last_name VARCHAR(50),
    ALTER COLUMN display_name TYPE VARCHAR(101);
