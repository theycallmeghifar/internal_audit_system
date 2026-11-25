namespace Aldis.Application.Interfaces.Services;

public class TokenUserClaim
{
    public int UserId { get; set; }
    public string EmployeeId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Fullname { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
}

public interface ITokenService
{
    string GenerateToken(TokenUserClaim user);
    TokenUserClaim? ValidateToken(string token);
}
