using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace InvoicePilot.Api.Services;

public class ClaudeInvoiceItem
{
    public string? Description { get; set; }
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public decimal? PriceExVat { get; set; }
    public decimal? VatRate { get; set; }
    public decimal? VatAmount { get; set; }
    public decimal? TotalAmount { get; set; }
}

public class ClaudeInvoiceResult
{
    public string? InvoiceNumber { get; set; }
    public string? InvoiceDate { get; set; }
    public string? DueDate { get; set; }
    public string? Supplier { get; set; }
    public string? Customer { get; set; }
    public string? SupplierTaxId { get; set; }
    public string? SupplierBankAccount { get; set; }
    public string? PaymentMethod { get; set; }
    public string? Currency { get; set; }
    public string? Notes { get; set; }
    public List<ClaudeInvoiceItem> Items { get; set; } = new();
    public decimal? NetAmount { get; set; }
    public decimal? VatAmount { get; set; }
    public decimal? TotalAmount { get; set; }
    public decimal? VatRate { get; set; }
}

public class ClaudeService
{
    private const string ApiUrl = "https://api.anthropic.com/v1/messages";
    private const string AnthropicVersion = "2023-06-01";

    private const string SystemPrompt = """
You are an expert assistant for Macedonian accounting.
Analyze the invoice and extract all visible data.

Return ONLY a valid JSON object with this exact structure, no markdown, no explanation:
{
  "invoiceNumber": "...",
  "invoiceDate": "YYYY-MM-DD",
  "dueDate": "YYYY-MM-DD",
  "supplier": "full supplier name",
  "customer": "full customer name",
  "supplierTaxId": "...",
  "supplierBankAccount": "...",
  "paymentMethod": "...",
  "currency": "MKD",
  "notes": "...",
  "items": [
    {
      "description": "...",
      "quantity": 0.00,
      "unit": "...",
      "priceExVat": 0.00,
      "vatRate": 5,
      "vatAmount": 0.00,
      "totalAmount": 0.00
    }
  ],
  "netAmount": 0.00,
  "vatAmount": 0.00,
  "totalAmount": 0.00,
  "vatRate": 5
}

Rules:
- vatRate must be 0, 5, 10, or 18 (Macedonian VAT rates only)
- All monetary values are numbers, not strings
- Dates must be in YYYY-MM-DD format
- If a field is not visible in the invoice, use null
- Return ONLY the raw JSON object, nothing else
""";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        NumberHandling = JsonNumberHandling.AllowReadingFromString,
    };

    private readonly IConfiguration _configuration;
    private readonly HttpClient _httpClient;

    public ClaudeService(IConfiguration configuration)
    {
        _configuration = configuration;
        _httpClient = new HttpClient { Timeout = TimeSpan.FromMinutes(2) };
    }

    public async Task<ClaudeInvoiceResult> ExtractInvoiceDataAsync(string base64Content, string mimeType, string? companyContext = null)
    {
        var apiKey = _configuration["Claude:ApiKey"];
        var model = _configuration["Claude:Model"] ?? "claude-haiku-4-5-20251001";

        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Claude API key is not configured. Check the .env file.");

        var systemPrompt = SystemPrompt;
        if (!string.IsNullOrWhiteSpace(companyContext))
        {
            systemPrompt += "\n\nAdditional context about this company (use it to improve classification and field accuracy):\n" + companyContext.Trim();
        }

        var sourceType = mimeType == "application/pdf" ? "document" : "image";

        var payload = new
        {
            model,
            max_tokens = 1024,
            system = systemPrompt,
            messages = new object[]
            {
                new
                {
                    role = "user",
                    content = new object[]
                    {
                        new
                        {
                            type = sourceType,
                            source = new
                            {
                                type = "base64",
                                media_type = mimeType,
                                data = base64Content,
                            },
                        },
                        new
                        {
                            type = "text",
                            text = "Extract all invoice data and return JSON.",
                        },
                    },
                },
            },
        };

        var json = JsonSerializer.Serialize(payload);

        using var request = new HttpRequestMessage(HttpMethod.Post, ApiUrl)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
        request.Headers.Add("x-api-key", apiKey);
        request.Headers.Add("anthropic-version", AnthropicVersion);

        using var response = await _httpClient.SendAsync(request);
        var body = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"Claude API returned {(int)response.StatusCode}: {body}");

        using var doc = JsonDocument.Parse(body);
        var text = doc.RootElement
            .GetProperty("content")[0]
            .GetProperty("text")
            .GetString() ?? string.Empty;

        var cleaned = StripCodeFences(text).Trim();

        var result = JsonSerializer.Deserialize<ClaudeInvoiceResult>(cleaned, JsonOptions);
        if (result is null)
            throw new InvalidOperationException("Failed to parse Claude response as JSON.");

        return result;
    }

    private static string StripCodeFences(string input)
    {
        var lines = input.Split('\n');
        var filtered = lines.Where(l => !l.TrimStart().StartsWith("```"));
        return string.Join('\n', filtered);
    }
}
