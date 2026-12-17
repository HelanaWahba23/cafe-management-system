using System.ComponentModel.DataAnnotations;
using CafeManagement.Api.Domain;
using CafeManagement.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace CafeManagement.Api.Controllers;

[ApiController]
[Route("api/auth")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuthController(UserManager<IdentityUser> users, IAntiforgery antiforgery,
    SignInManager<IdentityUser> signIn, CafeDbContext db) : ControllerBase
{
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        return Ok(new { email = user.Email, roles = await users.GetRolesAsync(user) });
    }

    [AllowAnonymous]
    [HttpGet("antiforgery")]
    public IActionResult Antiforgery()
        => Ok(new { requestToken = antiforgery.GetAndStoreTokens(HttpContext).RequestToken });

    [AllowAnonymous]
    [HttpPost("login")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(LoginInput input)
    {
        var user = await users.FindByEmailAsync(input.Email.Trim());
        if (user is not null)
        {
            var roles = await users.GetRolesAsync(user);
            var isStaff = roles.Contains("Admin") || roles.Contains("Cashier");
            if (isStaff == input.Staff)
            {
                var result = await signIn.PasswordSignInAsync(user, input.Password, false, true);
                if (result.Succeeded) return Ok(new { email = user.Email, roles });
            }
        }
        return BadRequest(new { message = "Unable to sign in. Check your details and try again." });
    }

    [AllowAnonymous]
    [HttpPost("register")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Register(RegistrationInput input, CancellationToken ct)
    {
        if (User.Identity?.IsAuthenticated == true)
            return Conflict(new { message = "Sign out before creating a new account." });

        if (input.Password != input.ConfirmPassword)
            return BadRequest(new { message = "Passwords must match." });

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var email = input.Email.Trim();
        var user = new IdentityUser { UserName = email, Email = email };
        var result = await users.CreateAsync(user, input.Password);
        if (!result.Succeeded)
            return BadRequest(new { message = string.Join(" ", result.Errors.Select(error => error.Description)) });

        db.CustomerProfiles.Add(new CustomerProfile
        {
            UserId = user.Id, DisplayName = input.DisplayName.Trim(), Phone = input.Phone.Trim()
        });
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        await signIn.SignInAsync(user, false);
        return Ok(new { email, roles = Array.Empty<string>() });
    }

    [Authorize]
    [HttpPost("logout")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await signIn.SignOutAsync();
        return NoContent();
    }

    public sealed record LoginInput(
        [Required, EmailAddress, StringLength(256)] string Email,
        [Required, StringLength(128)] string Password, bool Staff);

    public sealed record RegistrationInput(
        [Required, StringLength(120)] string DisplayName,
        [Required, EmailAddress, StringLength(256)] string Email,
        [Required, StringLength(40)] string Phone,
        [Required, StringLength(128, MinimumLength = 8)] string Password,
        [Required, StringLength(128)] string ConfirmPassword);
}
