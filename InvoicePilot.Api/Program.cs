using InvoicePilot.Api.Services;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

LoadDotEnv(Path.Combine(builder.Environment.ContentRootPath, ".env"));
builder.Configuration["Claude:ApiKey"] = Environment.GetEnvironmentVariable("CLAUDE_API_KEY");
builder.Configuration["Claude:Model"] = Environment.GetEnvironmentVariable("CLAUDE_MODEL");

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    });

builder.Services.AddOpenApi();

builder.Services.AddSingleton<ICompanyService, CompanyService>();
builder.Services.AddSingleton<IInvoiceService, InvoiceService>();
builder.Services.AddSingleton<ClaudeService>();
builder.Services.AddHttpClient();

const string CorsPolicy = "AllowUi";

var frontendUrl = Environment.GetEnvironmentVariable("FRONTEND_URL") 
                  ?? "http://localhost:5173";

builder.Services.AddCors(options =>
{
    options.AddPolicy(CorsPolicy, policy =>
    {
        policy.WithOrigins(frontendUrl)
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});


var app = builder.Build();

var uploadsDir = DataPaths.GetUploadsDir(app.Environment);

app.MapOpenApi();

app.UseCors(CorsPolicy);
app.UseStaticFiles(new Microsoft.AspNetCore.Builder.StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(
        Path.Combine(app.Environment.ContentRootPath, "wwwroot")),
    RequestPath = ""
});
app.UseStaticFiles(new Microsoft.AspNetCore.Builder.StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadsDir),
    RequestPath = "/uploads"
});

app.MapControllers();

app.Run();

static void LoadDotEnv(string path)
{
    if (!File.Exists(path)) return;
    foreach (var rawLine in File.ReadAllLines(path))
    {
        var line = rawLine.Trim();
        if (line.Length == 0 || line.StartsWith('#')) continue;
        var idx = line.IndexOf('=');
        if (idx <= 0) continue;
        var key = line[..idx].Trim();
        var value = line[(idx + 1)..].Trim();
        if (value.Length >= 2 && ((value[0] == '"' && value[^1] == '"') || (value[0] == '\'' && value[^1] == '\'')))
            value = value[1..^1];
        Environment.SetEnvironmentVariable(key, value);
    }
}