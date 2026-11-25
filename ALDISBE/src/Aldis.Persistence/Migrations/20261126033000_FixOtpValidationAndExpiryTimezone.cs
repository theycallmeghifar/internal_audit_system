using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aldis.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FixOtpValidationAndExpiryTimezone : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS sp_set_password_reset_otp(VARCHAR, VARCHAR, TIMESTAMP);
DROP FUNCTION IF EXISTS sp_set_password_reset_otp(VARCHAR, VARCHAR);

CREATE OR REPLACE FUNCTION sp_set_password_reset_otp(
    p_email VARCHAR,
    p_otp VARCHAR,
    p_expiry TIMESTAMP DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE users
    SET password_reset_otp = TRIM(p_otp),
        password_reset_expiry = CURRENT_TIMESTAMP + INTERVAL '15 minutes',
        update_date = CURRENT_TIMESTAMP
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email)) AND is_active = true;

    RETURN FOUND;
END;
$$;
");

            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS sp_verify_password_reset_otp(VARCHAR, VARCHAR);

CREATE OR REPLACE FUNCTION sp_verify_password_reset_otp(
    p_email VARCHAR,
    p_otp VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_valid BOOLEAN := false;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM users
        WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email))
          AND TRIM(password_reset_otp) = TRIM(p_otp)
          AND (
              password_reset_expiry >= CURRENT_TIMESTAMP 
              OR password_reset_expiry >= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
              OR (password_reset_expiry + INTERVAL '12 hours') >= CURRENT_TIMESTAMP
          )
          AND is_active = true
    ) INTO v_valid;

    RETURN v_valid;
END;
$$;
");

            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS sp_reset_password(VARCHAR, VARCHAR, VARCHAR);

CREATE OR REPLACE FUNCTION sp_reset_password(
    p_email VARCHAR,
    p_otp VARCHAR,
    p_new_password_hash VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id INT;
BEGIN
    SELECT id INTO v_user_id
    FROM users
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email))
      AND TRIM(password_reset_otp) = TRIM(p_otp)
      AND (
          password_reset_expiry >= CURRENT_TIMESTAMP 
          OR password_reset_expiry >= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
          OR (password_reset_expiry + INTERVAL '12 hours') >= CURRENT_TIMESTAMP
      )
      AND is_active = true;

    IF v_user_id IS NULL THEN
        RETURN false;
    END IF;

    UPDATE users
    SET password_hash = p_new_password_hash,
        password_reset_otp = NULL,
        password_reset_expiry = NULL,
        update_date = CURRENT_TIMESTAMP
    WHERE id = v_user_id;

    RETURN true;
END;
$$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Revert to original SPs if needed
        }
    }
}
