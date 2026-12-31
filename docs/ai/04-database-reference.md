# Database reference

> ALDIS-BL-001 | AKB v1.0.0 | Stage 07 static review completed | Static inspection only. Paths relative to repository root.

PostgreSQL target 14.0.0; dump 17.6. Source: `ALDIS_Database_Schema_BL001.sql`. Schema only used here; no row values, credentials or hashes reproduced. EF context `ALDISBE/src/Aldis.Persistence/Context/AldisDbContext.cs`, factory `AldisDbContextFactory.cs`, mappings `Configurations/`, migrations `Migrations/` under Persistence.
## Table definitions

### `"__EFMigrationsHistory"`
```sql
migration_id character varying(150) NOT NULL,
    product_version character varying(32) NOT NULL
```

### `activity_logs`
```sql
id integer NOT NULL,
    user_id integer,
    activity character varying(255) NOT NULL,
    log_datetime timestamp without time zone NOT NULL,
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `audit_auditees`
```sql
id integer NOT NULL,
    audit_header_id integer NOT NULL,
    user_id integer NOT NULL,
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `audit_auditors`
```sql
id integer NOT NULL,
    audit_header_id integer NOT NULL,
    user_id integer NOT NULL,
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `audit_detail_attachments`
```sql
id integer NOT NULL,
    audit_detail_id integer NOT NULL,
    file_name character varying(255) NOT NULL,
    file_path character varying(255) NOT NULL,
    file_size integer,
    file_type character varying(100),
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `audit_details`
```sql
id integer NOT NULL,
    audit_header_id integer NOT NULL,
    standard_reference character varying(255) NOT NULL,
    question text NOT NULL,
    objective_evidence_finding text,
    finding_category character varying(50),
    area_department_process character varying(255),
    reference_document character varying(255),
    pic_id integer,
    due_date date,
    improvement_completion_date date,
    improvement_cause_analysis text,
    improvement_corrective_action text,
    status character varying(50),
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL,
    review_decision character varying(20),
    reviewed_by character varying(100),
    reviewed_date timestamp without time zone
```

### `audit_headers`
```sql
id integer NOT NULL,
    title character varying(255) NOT NULL,
    iso_standard_id integer,
    department_id integer,
    audit_date date NOT NULL,
    status character varying(50),
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL,
    audit_time time without time zone,
    started_by character varying(100),
    started_date timestamp without time zone
```

### `departments`
```sql
id integer NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(150) NOT NULL,
    head_user_id integer,
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `iso_categories`
```sql
id integer NOT NULL,
    name character varying(150) NOT NULL,
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `iso_standards`
```sql
id integer NOT NULL,
    code character varying(100) NOT NULL,
    version character varying(50),
    title character varying(255) NOT NULL,
    category_id integer,
    effective_date date,
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL
```

### `users`
```sql
id integer NOT NULL,
    employee_id character varying(50) NOT NULL,
    fullname character varying(255) NOT NULL,
    nickname character varying(100),
    email character varying(255) NOT NULL,
    department_id integer,
    job_level character varying(100),
    job_title character varying(150),
    role character varying(50),
    created_by character varying(100) NOT NULL,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    update_by character varying(100),
    update_date timestamp without time zone,
    is_active boolean DEFAULT true NOT NULL,
    password_hash character varying(255),
    password_reset_otp character varying(10),
    password_reset_expiry timestamp without time zone
```

## Constraints and indexes
```sql
ALTER TABLE ONLY public."__EFMigrationsHistory"
    ADD CONSTRAINT pk___ef_migrations_history PRIMARY KEY (migration_id);
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT pk_activity_logs PRIMARY KEY (id);
ALTER TABLE ONLY public.audit_auditees
    ADD CONSTRAINT pk_audit_auditees PRIMARY KEY (id);
ALTER TABLE ONLY public.audit_auditors
    ADD CONSTRAINT pk_audit_auditors PRIMARY KEY (id);
ALTER TABLE ONLY public.audit_detail_attachments
    ADD CONSTRAINT pk_audit_detail_attachments PRIMARY KEY (id);
ALTER TABLE ONLY public.audit_details
    ADD CONSTRAINT pk_audit_details PRIMARY KEY (id);
ALTER TABLE ONLY public.audit_headers
    ADD CONSTRAINT pk_audit_headers PRIMARY KEY (id);
ALTER TABLE ONLY public.departments
    ADD CONSTRAINT pk_departments PRIMARY KEY (id);
ALTER TABLE ONLY public.iso_categories
    ADD CONSTRAINT pk_iso_categories PRIMARY KEY (id);
ALTER TABLE ONLY public.iso_standards
    ADD CONSTRAINT pk_iso_standards PRIMARY KEY (id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT pk_users PRIMARY KEY (id);
CREATE INDEX ix_activity_logs_log_datetime ON public.activity_logs USING btree (log_datetime);
CREATE INDEX ix_activity_logs_user_id ON public.activity_logs USING btree (user_id);
CREATE UNIQUE INDEX ix_audit_auditees_audit_header_id_user_id ON public.audit_auditees USING btree (audit_header_id, user_id);
CREATE INDEX ix_audit_auditees_user_id ON public.audit_auditees USING btree (user_id);
CREATE UNIQUE INDEX ix_audit_auditors_audit_header_id_user_id ON public.audit_auditors USING btree (audit_header_id, user_id);
CREATE INDEX ix_audit_auditors_user_id ON public.audit_auditors USING btree (user_id);
CREATE INDEX ix_audit_detail_attachments_audit_detail_id ON public.audit_detail_attachments USING btree (audit_detail_id);
CREATE INDEX ix_audit_details_audit_header_id ON public.audit_details USING btree (audit_header_id);
CREATE INDEX ix_audit_details_pic_id ON public.audit_details USING btree (pic_id);
CREATE INDEX ix_audit_headers_department_id ON public.audit_headers USING btree (department_id);
CREATE INDEX ix_audit_headers_iso_standard_id ON public.audit_headers USING btree (iso_standard_id);
CREATE UNIQUE INDEX ix_departments_code ON public.departments USING btree (code);
CREATE INDEX ix_departments_head_user_id ON public.departments USING btree (head_user_id);
CREATE INDEX ix_iso_standards_category_id ON public.iso_standards USING btree (category_id);
CREATE INDEX ix_iso_standards_code ON public.iso_standards USING btree (code);
CREATE INDEX ix_users_department_id ON public.users USING btree (department_id);
CREATE UNIQUE INDEX ix_users_email ON public.users USING btree (email);
CREATE UNIQUE INDEX ix_users_employee_id ON public.users USING btree (employee_id);
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT fk_activity_logs_users_user_id FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.audit_auditees
    ADD CONSTRAINT fk_audit_auditees_audit_headers_audit_header_id FOREIGN KEY (audit_header_id) REFERENCES public.audit_headers(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.audit_auditees
    ADD CONSTRAINT fk_audit_auditees_users_user_id FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.audit_auditors
    ADD CONSTRAINT fk_audit_auditors_audit_headers_audit_header_id FOREIGN KEY (audit_header_id) REFERENCES public.audit_headers(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.audit_auditors
    ADD CONSTRAINT fk_audit_auditors_users_user_id FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.audit_detail_attachments
    ADD CONSTRAINT fk_audit_detail_attachments_audit_details_audit_detail_id FOREIGN KEY (audit_detail_id) REFERENCES public.audit_details(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.audit_details
    ADD CONSTRAINT fk_audit_details_audit_headers_audit_header_id FOREIGN KEY (audit_header_id) REFERENCES public.audit_headers(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.audit_details
    ADD CONSTRAINT fk_audit_details_users_pic_id FOREIGN KEY (pic_id) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.audit_headers
    ADD CONSTRAINT fk_audit_headers_departments_department_id FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.audit_headers
    ADD CONSTRAINT fk_audit_headers_iso_standards_iso_standard_id FOREIGN KEY (iso_standard_id) REFERENCES public.iso_standards(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.departments
    ADD CONSTRAINT fk_departments_users_head_user_id FOREIGN KEY (head_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.iso_standards
    ADD CONSTRAINT fk_iso_standards_iso_categories_category_id FOREIGN KEY (category_id) REFERENCES public.iso_categories(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_departments_department_id FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE RESTRICT;
```
## Function signatures
- `public.sp_create_activity_log(p_user_id integer, p_activity character varying, p_created_by character varying) RETURNS integer`
- `public.sp_create_department(p_code character varying, p_name character varying, p_head_user_id integer, p_created_by character varying) RETURNS integer`
- `public.sp_create_iso_category(p_name character varying, p_created_by character varying) RETURNS integer`
- `public.sp_create_iso_standard(p_code character varying, p_version character varying, p_title character varying, p_category_id integer, p_effective_date date, p_created_by character varying) RETURNS integer`
- `public.sp_create_user(p_employee_id character varying, p_fullname character varying, p_nickname character varying, p_email character varying, p_department_id integer, p_job_level character varying, p_job_title character varying, p_role character varying, p_created_by character varying, p_password_hash character varying DEFAULT NULL::character varying) RETURNS integer`
- `public.sp_delete_department(p_id integer, p_update_by character varying) RETURNS boolean`
- `public.sp_delete_iso_category(p_id integer, p_update_by character varying) RETURNS boolean`
- `public.sp_delete_iso_standard(p_id integer, p_update_by character varying) RETURNS boolean`
- `public.sp_delete_user(p_id integer, p_update_by character varying) RETURNS boolean`
- `public.sp_get_activity_logs(p_from timestamp without time zone DEFAULT NULL::timestamp without time zone, p_to timestamp without time zone DEFAULT NULL::timestamp without time zone) RETURNS TABLE(id integer, user_id integer, user_email character varying, user_name character varying, activity character varying, log_datetime timestamp without time zone, is_active boolean)`
- `public.sp_get_department_by_id(p_id integer) RETURNS TABLE(id integer, code character varying, name character varying, head_user_id integer, head_user_name character varying, head_user_email character varying, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_departments() RETURNS TABLE(id integer, code character varying, name character varying, head_user_id integer, head_user_name character varying, head_user_email character varying, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_iso_categories() RETURNS TABLE(id integer, name character varying, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_iso_category_by_id(p_id integer) RETURNS TABLE(id integer, name character varying, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_iso_standard_by_id(p_id integer) RETURNS TABLE(id integer, code character varying, version character varying, title character varying, category_id integer, category_name character varying, effective_date date, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_iso_standards() RETURNS TABLE(id integer, code character varying, version character varying, title character varying, category_id integer, category_name character varying, effective_date date, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_user_by_email(p_email character varying) RETURNS TABLE(id integer, employee_id character varying, fullname character varying, nickname character varying, email character varying, department_id integer, department_name character varying, job_level character varying, job_title character varying, role character varying, password_hash character varying, is_active boolean)`
- `public.sp_get_user_by_id(p_id integer) RETURNS TABLE(id integer, employee_id character varying, fullname character varying, nickname character varying, email character varying, department_id integer, department_name character varying, job_level character varying, job_title character varying, role character varying, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_get_users() RETURNS TABLE(id integer, employee_id character varying, fullname character varying, nickname character varying, email character varying, department_id integer, department_name character varying, job_level character varying, job_title character varying, role character varying, created_by character varying, created_date timestamp without time zone, update_by character varying, update_date timestamp without time zone, is_active boolean)`
- `public.sp_reset_password(p_email character varying, p_otp character varying, p_new_password_hash character varying) RETURNS boolean`
- `public.sp_set_password_reset_otp(p_email character varying, p_otp character varying, p_expiry timestamp without time zone DEFAULT NULL::timestamp without time zone) RETURNS boolean`
- `public.sp_update_department(p_id integer, p_code character varying, p_name character varying, p_head_user_id integer, p_update_by character varying) RETURNS boolean`
- `public.sp_update_iso_category(p_id integer, p_name character varying, p_update_by character varying) RETURNS boolean`
- `public.sp_update_iso_standard(p_id integer, p_code character varying, p_version character varying, p_title character varying, p_category_id integer, p_effective_date date, p_update_by character varying) RETURNS boolean`
- `public.sp_update_user(p_id integer, p_employee_id character varying, p_fullname character varying, p_nickname character varying, p_email character varying, p_department_id integer, p_job_level character varying, p_job_title character varying, p_role character varying, p_update_by character varying) RETURNS boolean`
- `public.sp_update_user_password(p_user_id integer, p_password_hash character varying) RETURNS boolean`
- `public.sp_verify_password_reset_otp(p_email character varying, p_otp character varying) RETURNS boolean`

## Repository function usage
- `ActivityLogRepository.cs`: sp_create_activity_log, sp_get_activity_logs
- `AuditRepository.cs`: No sp_ references; EF Core audit access
- `DepartmentRepository.cs`: sp_create_department, sp_delete_department, sp_get_department_by_id, sp_get_departments, sp_update_department
- `IsoCategoryRepository.cs`: sp_create_iso_category, sp_delete_iso_category, sp_get_iso_categories, sp_get_iso_category_by_id, sp_update_iso_category
- `IsoStandardRepository.cs`: sp_create_iso_standard, sp_delete_iso_standard, sp_get_iso_standard_by_id, sp_get_iso_standards, sp_update_iso_standard
- `UserRepository.cs`: sp_create_user, sp_delete_user, sp_get_user_by_email, sp_get_user_by_id, sp_get_users, sp_reset_password, sp_set_password_reset_otp, sp_update_user, sp_update_user_password, sp_verify_password_reset_otp

## Migration history (source filenames)
- `20261023220657_InitialCreate.cs`
- `20261023222646_AddStoredProcedures.cs`
- `20261115043500_UpdateStoredProceduresNullIfZero.cs`
- `20261116011000_FixIsoStandardEffectiveDateType.cs`
- `20261116013000_AddAuditWorkflowColumns.cs`
- `20261126014500_AddUserAuthColumnsAndStoredProcedures.cs`
- `20261126023000_AddCrudStoredProceduresAndIndexes.cs`
- `20261126033000_FixOtpValidationAndExpiryTimezone.cs`
- `20261208072000_RemoveUnusedStoredProcedures.cs`
## Migration safety
Existing guide `ALDISBE/docs/database/EF_Npsql.md`. From ALDISBE: `dotnet ef migrations add <MigrationName> --project src/Aldis.Persistence --startup-project src/Aldis.Api`. Review Up/Down and generated SQL before applying. Do not edit applied migrations. `dotnet ef database update --project src/Aldis.Persistence --startup-project src/Aldis.Api` mutates DB; only approved target. Startup invokes ApplyMigrationsAsync; do not run API against unknown DB. PostgreSQL functions are not independent COMMIT transactions; preserve caller transaction and exception semantics. Dump is not safe to restore to target without review. Password OTP functions contain broad expiry fallback; assess separately before production.
