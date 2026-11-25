namespace Aldis.Contracts.Departments;

public class UpdateDepartmentRequest
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int? HeadUserId { get; set; }
    public string? UpdateBy { get; set; }
}
