namespace Aldis.Contracts.Standards;

public class UpdateIsoStandardRequest
{
    public string Code { get; set; } = string.Empty;
    public string Version { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int? CategoryId { get; set; }
    public DateOnly? EffectiveDate { get; set; }
    public string? UpdateBy { get; set; }
}
