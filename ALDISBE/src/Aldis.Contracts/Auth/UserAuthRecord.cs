using Aldis.Contracts.Users;

namespace Aldis.Contracts.Auth;

public class UserAuthRecord
{
    public UserResponse User { get; set; } = default!;
    public string? PasswordHash { get; set; }
}
