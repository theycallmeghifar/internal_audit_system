using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aldis.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUserAuthColumnsAndStoredProcedures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "password_hash",
                table: "users",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "password_reset_otp",
                table: "users",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "password_reset_expiry",
                table: "users",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS sp_create_user(VARCHAR, VARCHAR, VARCHAR, VARCHAR, INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR);

CREATE OR REPLACE FUNCTION sp_create_user(
    p_employee_id VARCHAR,
    p_fullname VARCHAR,
    p_nickname VARCHAR,
    p_email VARCHAR,
    p_department_id INT,
    p_job_level VARCHAR,
    p_job_title VARCHAR,
    p_role VARCHAR,
    p_created_by VARCHAR,
    p_password_hash VARCHAR DEFAULT NULL
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_new_id INT;
BEGIN
    INSERT INTO users (
        employee_id, fullname, nickname, email, department_id,
        job_level, job_title, role, created_by, created_date, is_active, password_hash
    )
    VALUES (
        p_employee_id, p_fullname, p_nickname, p_email, NULLIF(p_department_id, 0),
        p_job_level, p_job_title, p_role, p_created_by, CURRENT_TIMESTAMP, true, p_password_hash
    )
    RETURNING id INTO v_new_id;

    RETURN v_new_id;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_create_user: %', SQLERRM;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_get_user_by_email(p_email VARCHAR)
RETURNS TABLE (
    id INT,
    employee_id VARCHAR,
    fullname VARCHAR,
    nickname VARCHAR,
    email VARCHAR,
    department_id INT,
    department_name VARCHAR,
    job_level VARCHAR,
    job_title VARCHAR,
    role VARCHAR,
    password_hash VARCHAR,
    is_active BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id,
        u.employee_id,
        u.fullname,
        u.nickname,
        u.email,
        u.department_id,
        d.name AS department_name,
        u.job_level,
        u.job_title,
        u.role,
        u.password_hash,
        u.is_active
    FROM users u
    LEFT JOIN departments d ON u.department_id = d.id
    WHERE LOWER(TRIM(u.email)) = LOWER(TRIM(p_email))
    LIMIT 1;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_update_user_password(
    p_user_id INT,
    p_password_hash VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE users
    SET password_hash = p_password_hash,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_user_id;

    RETURN FOUND;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_set_password_reset_otp(
    p_email VARCHAR,
    p_otp VARCHAR,
    p_expiry TIMESTAMP
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE users
    SET password_reset_otp = p_otp,
        password_reset_expiry = p_expiry,
        update_date = CURRENT_TIMESTAMP
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email)) AND is_active = true;

    RETURN FOUND;
END;
$$;
");

            migrationBuilder.Sql(@"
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
          AND password_reset_otp = p_otp
          AND password_reset_expiry >= CURRENT_TIMESTAMP
          AND is_active = true
    ) INTO v_valid;

    RETURN v_valid;
END;
$$;
");

            migrationBuilder.Sql(@"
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
      AND password_reset_otp = p_otp
      AND password_reset_expiry >= CURRENT_TIMESTAMP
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
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_reset_password(VARCHAR, VARCHAR, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_verify_password_reset_otp(VARCHAR, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_set_password_reset_otp(VARCHAR, VARCHAR, TIMESTAMP);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_update_user_password(INT, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_get_user_by_email(VARCHAR);");

            migrationBuilder.DropColumn(
                name: "password_hash",
                table: "users");

            migrationBuilder.DropColumn(
                name: "password_reset_otp",
                table: "users");

            migrationBuilder.DropColumn(
                name: "password_reset_expiry",
                table: "users");
        }
    }
}
