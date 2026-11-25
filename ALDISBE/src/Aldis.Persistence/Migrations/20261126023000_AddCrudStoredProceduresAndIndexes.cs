using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aldis.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCrudStoredProceduresAndIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. Performance Indexes
            migrationBuilder.Sql(@"
CREATE INDEX IF NOT EXISTS ix_activity_logs_log_datetime ON activity_logs (log_datetime);
CREATE INDEX IF NOT EXISTS ix_activity_logs_user_id ON activity_logs (user_id);
CREATE INDEX IF NOT EXISTS ix_users_department_id ON users (department_id);
CREATE INDEX IF NOT EXISTS ix_users_employee_id ON users (employee_id);
CREATE INDEX IF NOT EXISTS ix_users_email ON users (email);
CREATE INDEX IF NOT EXISTS ix_departments_code ON departments (code);
CREATE INDEX IF NOT EXISTS ix_departments_head_user_id ON departments (head_user_id);
CREATE INDEX IF NOT EXISTS ix_iso_standards_category_id ON iso_standards (category_id);
CREATE INDEX IF NOT EXISTS ix_iso_standards_code ON iso_standards (code);
");

            // 2. Activity Log SPs
            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_get_activity_logs(p_from TIMESTAMP DEFAULT NULL, p_to TIMESTAMP DEFAULT NULL)
RETURNS TABLE (
    id INT,
    user_id INT,
    user_email VARCHAR,
    user_name VARCHAR,
    activity VARCHAR,
    log_datetime TIMESTAMP,
    is_active BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        l.id,
        l.user_id,
        COALESCE(u.email, '') AS user_email,
        COALESCE(u.fullname, 'System') AS user_name,
        l.activity,
        l.log_datetime,
        l.is_active
    FROM activity_logs l
    LEFT JOIN users u ON l.user_id = u.id
    WHERE l.is_active = true
      AND (p_from IS NULL OR l.log_datetime >= p_from)
      AND (p_to IS NULL OR l.log_datetime <= p_to)
    ORDER BY l.log_datetime DESC, l.id DESC;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_create_activity_log(
    p_user_id INT,
    p_activity VARCHAR,
    p_created_by VARCHAR
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_new_id INT;
BEGIN
    INSERT INTO activity_logs (user_id, activity, log_datetime, created_by, created_date, is_active)
    VALUES (NULLIF(p_user_id, 0), p_activity, CURRENT_TIMESTAMP, p_created_by, CURRENT_TIMESTAMP, true)
    RETURNING id INTO v_new_id;

    RETURN v_new_id;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_create_activity_log: %', SQLERRM;
END;
$$;
");

            // 3. User CRUD SPs (GetById, Update, Delete)
            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_get_user_by_id(p_id INT)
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
    created_by VARCHAR,
    created_date TIMESTAMP,
    update_by VARCHAR,
    update_date TIMESTAMP,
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
        u.created_by,
        u.created_date,
        u.update_by,
        u.update_date,
        u.is_active
    FROM users u
    LEFT JOIN departments d ON u.department_id = d.id
    WHERE u.id = p_id
    LIMIT 1;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_update_user(
    p_id INT,
    p_employee_id VARCHAR,
    p_fullname VARCHAR,
    p_nickname VARCHAR,
    p_email VARCHAR,
    p_department_id INT,
    p_job_level VARCHAR,
    p_job_title VARCHAR,
    p_role VARCHAR,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE users
    SET employee_id = p_employee_id,
        fullname = p_fullname,
        nickname = p_nickname,
        email = p_email,
        department_id = NULLIF(p_department_id, 0),
        job_level = p_job_level,
        job_title = p_job_title,
        role = p_role,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_update_user: %', SQLERRM;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_delete_user(
    p_id INT,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE users
    SET is_active = false,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_delete_user: %', SQLERRM;
END;
$$;
");

            // 4. Department CRUD SPs (GetById, Update, Delete)
            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_get_department_by_id(p_id INT)
RETURNS TABLE (
    id INT,
    code VARCHAR,
    name VARCHAR,
    head_user_id INT,
    head_user_name VARCHAR,
    head_user_email VARCHAR,
    created_by VARCHAR,
    created_date TIMESTAMP,
    update_by VARCHAR,
    update_date TIMESTAMP,
    is_active BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        d.id,
        d.code,
        d.name,
        d.head_user_id,
        u.fullname AS head_user_name,
        u.email AS head_user_email,
        d.created_by,
        d.created_date,
        d.update_by,
        d.update_date,
        d.is_active
    FROM departments d
    LEFT JOIN users u ON d.head_user_id = u.id
    WHERE d.id = p_id
    LIMIT 1;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_update_department(
    p_id INT,
    p_code VARCHAR,
    p_name VARCHAR,
    p_head_user_id INT,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE departments
    SET code = p_code,
        name = p_name,
        head_user_id = NULLIF(p_head_user_id, 0),
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_update_department: %', SQLERRM;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_delete_department(
    p_id INT,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE departments
    SET is_active = false,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_delete_department: %', SQLERRM;
END;
$$;
");

            // 5. IsoCategory CRUD SPs (GetById, Update, Delete)
            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_get_iso_category_by_id(p_id INT)
RETURNS TABLE (
    id INT,
    name VARCHAR,
    created_by VARCHAR,
    created_date TIMESTAMP,
    update_by VARCHAR,
    update_date TIMESTAMP,
    is_active BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.id,
        c.name,
        c.created_by,
        c.created_date,
        c.update_by,
        c.update_date,
        c.is_active
    FROM iso_categories c
    WHERE c.id = p_id
    LIMIT 1;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_update_iso_category(
    p_id INT,
    p_name VARCHAR,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE iso_categories
    SET name = p_name,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_update_iso_category: %', SQLERRM;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_delete_iso_category(
    p_id INT,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE iso_categories
    SET is_active = false,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_delete_iso_category: %', SQLERRM;
END;
$$;
");

            // 6. IsoStandard CRUD SPs (GetById, Update, Delete)
            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_get_iso_standard_by_id(p_id INT)
RETURNS TABLE (
    id INT,
    code VARCHAR,
    version VARCHAR,
    title VARCHAR,
    category_id INT,
    category_name VARCHAR,
    effective_date DATE,
    created_by VARCHAR,
    created_date TIMESTAMP,
    update_by VARCHAR,
    update_date TIMESTAMP,
    is_active BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        s.id,
        s.code,
        s.version,
        s.title,
        s.category_id,
        c.name AS category_name,
        s.effective_date,
        s.created_by,
        s.created_date,
        s.update_by,
        s.update_date,
        s.is_active
    FROM iso_standards s
    LEFT JOIN iso_categories c ON s.category_id = c.id
    WHERE s.id = p_id
    LIMIT 1;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_update_iso_standard(
    p_id INT,
    p_code VARCHAR,
    p_version VARCHAR,
    p_title VARCHAR,
    p_category_id INT,
    p_effective_date DATE,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE iso_standards
    SET code = p_code,
        version = p_version,
        title = p_title,
        category_id = NULLIF(p_category_id, 0),
        effective_date = p_effective_date,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_update_iso_standard: %', SQLERRM;
END;
$$;
");

            migrationBuilder.Sql(@"
CREATE OR REPLACE FUNCTION sp_delete_iso_standard(
    p_id INT,
    p_update_by VARCHAR
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE iso_standards
    SET is_active = false,
        update_by = p_update_by,
        update_date = CURRENT_TIMESTAMP
    WHERE id = p_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Transaction failed in sp_delete_iso_standard: %', SQLERRM;
END;
$$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_delete_iso_standard(INT, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_update_iso_standard(INT, VARCHAR, VARCHAR, VARCHAR, INT, DATE, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_get_iso_standard_by_id(INT);");

            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_delete_iso_category(INT, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_update_iso_category(INT, VARCHAR, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_get_iso_category_by_id(INT);");

            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_delete_department(INT, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_update_department(INT, VARCHAR, VARCHAR, INT, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_get_department_by_id(INT);");

            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_delete_user(INT, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_update_user(INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR, INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_get_user_by_id(INT);");

            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_create_activity_log(INT, VARCHAR, VARCHAR);");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sp_get_activity_logs(TIMESTAMP, TIMESTAMP);");

            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_iso_standards_code;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_iso_standards_category_id;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_departments_head_user_id;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_departments_code;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_users_email;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_users_employee_id;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_users_department_id;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_activity_logs_user_id;");
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_activity_logs_log_datetime;");
        }
    }
}
