using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aldis.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemoveUnusedStoredProcedures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS sp_create_iso_standard(VARCHAR, VARCHAR, VARCHAR, INT, TIMESTAMP, VARCHAR);
DROP FUNCTION IF EXISTS sp_create_iso_standard(VARCHAR, VARCHAR, VARCHAR, INT, TIMESTAMPTZ, VARCHAR);
DROP FUNCTION IF EXISTS sp_create_user(VARCHAR, VARCHAR, VARCHAR, VARCHAR, INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS sp_set_password_reset_otp(VARCHAR, VARCHAR);
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // No-op: removed obsolete overloads/signatures are intentionally deprecated.
        }
    }
}
