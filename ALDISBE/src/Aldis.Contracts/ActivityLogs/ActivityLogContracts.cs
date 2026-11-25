namespace Aldis.Contracts.ActivityLogs;

public class ActivityLogResponse
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public string UserEmail { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Activity { get; set; } = string.Empty;
    public DateTime LogDatetime { get; set; }
    public bool IsActive { get; set; }
}

public class CreateActivityLogRequest
{
    public int? UserId { get; set; }
    public string Activity { get; set; } = string.Empty;
    public string? CreatedBy { get; set; }
}
