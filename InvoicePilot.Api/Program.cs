using InvoicePilot.Api.Services;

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

const string CorsPolicy = "AllowUi";
builder.Services.AddCors(options =>
{
    options.AddPolicy(CorsPolicy, policy =>
    {
        policy.WithOrigins("http://localhost:5173")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

builder.WebHost.ConfigureKestrel(options =>
{
    options.ListenLocalhost(5001);
});

var app = builder.Build();

app.MapOpenApi();

app.UseCors(CorsPolicy);
app.UseStaticFiles();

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
