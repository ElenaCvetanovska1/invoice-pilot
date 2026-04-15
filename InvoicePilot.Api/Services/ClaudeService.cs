using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace InvoicePilot.Api.Services;

public class ClaudeBankAccount
{
    public string? AccountNumber { get; set; }
    public string? BankName { get; set; }
}

public class ClaudeInvoiceItem
{
    public string? ItemCode { get; set; }
    public string? Description { get; set; }
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public decimal? ProtectedPrice { get; set; }
    public decimal? DiscountPercent { get; set; }
    public decimal? PriceExVat { get; set; }
    public decimal? NetAmount { get; set; }
    public decimal? VatRate { get; set; }
    public decimal? VatAmount { get; set; }
    public decimal? PriceInclVat { get; set; }
    public decimal? TotalAmount { get; set; }
}

public class ClaudeParty
{
    public string? Name { get; set; }
    public string? TaxId { get; set; }
    public string? RegistrationId { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? PostalCode { get; set; }
    public string? Country { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public List<ClaudeBankAccount> BankAccounts { get; set; } = new();
}

public class ClaudeSummary
{
    public decimal? NetAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public decimal? ShippingAmount { get; set; }
    public decimal? AdditionalCharges { get; set; }
    public decimal? VatAmount { get; set; }
    public decimal? TotalAmount { get; set; }
    public decimal? PaidAmount { get; set; }
    public decimal? AmountDue { get; set; }
}

public class ClaudeInvoiceResult
{
    public string? InvoiceNumber { get; set; }
    public string? InvoiceDate { get; set; }
    public string? DueDate { get; set; }
    public string? ServicePeriod { get; set; }
    public string? PlaceOfIssue { get; set; }
    public string? Supplier { get; set; }
    public string? Customer { get; set; }
    public ClaudeParty? SupplierParty { get; set; }
    public ClaudeParty? CustomerParty { get; set; }
    public string? PaymentMethod { get; set; }
    public string? Currency { get; set; }
    public string? Notes { get; set; }
    public List<ClaudeInvoiceItem> Items { get; set; } = new();
    public ClaudeSummary? Summary { get; set; }
    public Dictionary<string, JsonElement>? AdditionalFields { get; set; }
}

public class ClaudeService
{
    private const string ApiUrl = "https://api.anthropic.com/v1/messages";
    private const string AnthropicVersion = "2023-06-01";

    private const string SystemPrompt = """
You extract structured data from invoices in Macedonian, English, and other European languages.

Read the full invoice, including all pages.

Return ONLY one valid JSON object with this exact schema:

{
  "invoiceNumber": null,
  "invoiceDate": null,
  "dueDate": null,
  "servicePeriod": null,
  "placeOfIssue": null,
  "supplier": null,
  "customer": null,
  "supplierParty": {
    "name": null,
    "taxId": null,
    "registrationId": null,
    "address": null,
    "city": null,
    "postalCode": null,
    "country": null,
    "phone": null,
    "email": null,
    "bankAccounts": []
  },
  "customerParty": {
    "name": null,
    "taxId": null,
    "registrationId": null,
    "address": null,
    "city": null,
    "postalCode": null,
    "country": null,
    "phone": null,
    "email": null,
    "bankAccounts": []
  },
  "paymentMethod": null,
  "currency": null,
  "notes": null,
  "items": [],
  "summary": {
    "netAmount": null,
    "discountAmount": null,
    "shippingAmount": null,
    "additionalCharges": null,
    "vatAmount": null,
    "totalAmount": null,
    "paidAmount": null,
    "amountDue": null
  },
  "additionalFields": {}
}

Rules:
- Extract only visible data. Never guess.
- Use null for missing scalar fields and [] for missing arrays.
- Return raw JSON only. No markdown or explanation.
- Use null instead of empty strings.
- All numeric values must be numbers, not strings.
- Normalize dates to YYYY-MM-DD when clearly possible.
- Currency should be the main invoice currency (МКД/MKD/ден for Macedonian invoices, EUR, USD, etc.). Never use a VAT or tax label such as "ДДВ" as the currency. If the currency is not explicitly visible but the invoice is in Macedonian denar, use "МКД".
- Prefer semantic recognition over exact keyword matching.
- Recognize equivalent labels, abbreviations, OCR variations, multilingual labels, and regional variants.
- If multiple candidate values exist for the same field, choose the one most explicitly labeled.
- If uncertain, use null instead of guessing.

Party extraction:
- Fill supplierParty and customerParty with as much visible data as possible.
- Match fields by meaning, not only by exact labels.
- taxId is STRICTLY the legal tax identifier (ЕДБ — Единствен даночен број). Accept it only when the value is explicitly labeled as ЕДБ, ЕДБ МК, Даночен број, Tax ID, VAT number, VAT ID, EU Tax Number, Tax Number, PIB, or an unmistakable equivalent. A Macedonian ЕДБ is normally a 13-digit number (often starting with 4) with no dots or dashes.
- registrationId is STRICTLY the legal company registration number (ЕМБС — Единствен матичен број на субјектот). Accept it only when explicitly labeled as ЕМБС, Registration number, Company number, Registry number, or an unmistakable equivalent. A Macedonian ЕМБС is normally a 7-digit number.
- NEVER use customer/subscriber/account references as taxId or registrationId. Labels such as "Код на корисник", "Кориснички број", "Конто", "Конто број", "Customer code", "User code", "Account number", "Subscriber number", "Customer ID", "Reference number", "Број на сметка" are NOT tax or registration IDs — they belong in additionalFields, never in taxId/registrationId.
- If the invoice does not explicitly show ЕДБ or ЕМБС for a party, set taxId and/or registrationId to null. Do not substitute another identifier just to fill the field.
- ЕМБГ (Единствен матичен број на граѓанинот, the personal citizen ID) is NOT a company registration number — never put it in registrationId. If visible, place it in additionalFields.
- bank account data may appear as account, giro account, transaction account, IBAN, or similar payment/account labels.
- bank name may appear near the account number or on the same line.
- phone may appear under phone, tel, telephone, mobile, gsm, contact, or similar labels.
- email is any visible value containing "@".
- Supplier/customer details may appear in header, footer, side, billing, contact, or payment sections.
- supplier and customer must be consistent with their party blocks.

Bank accounts:
- Extract ALL visible bank accounts for supplier and customer.
- Store them only inside supplierParty.bankAccounts and customerParty.bankAccounts.
- Preserve them in document order.
- Each bankAccounts entry should be an object with:
  {
    "accountNumber": null,
    "bankName": null
  }
- If accountNumber is visible but bankName is not, use null for bankName.
- If bankName is visible but accountNumber is unclear, use null for accountNumber only when the bank clearly belongs to that party.

Items:
- Extract the most detailed item rows available.
- Each item should be an object with:
  {
    "itemCode": null,
    "description": null,
    "quantity": null,
    "unit": null,
    "protectedPrice": null,
    "discountPercent": null,
    "priceExVat": null,
    "netAmount": null,
    "vatRate": null,
    "vatAmount": null,
    "priceInclVat": null,
    "totalAmount": null
  }
- Extract every visible item-level field that matches the schema.
- If a field is not explicitly visible for that item, use null.
- Do not infer or invent item values that are not clearly shown.
- description is required for each extracted item.
- itemCode may correspond to labels such as Артикал, Шифра, Code, Item code, Product code, SKU, or similar.
- unit may correspond to labels such as ед.м., unit, unit of measure, measure, or similar.
- protectedPrice may correspond to labels such as Зашт.м.цена or similar protected/reference price labels.
- discountPercent may correspond to labels such as Раб%, Рабат %, discount %, rabat, discount, or similar. Only fill it when there is an explicit rabat/discount column or row with a non-zero value for that item; if the rabat column is empty, "/" or 0, set discountPercent to null. NEVER copy the VAT rate into discountPercent.
- Do not confuse discount/rabat with VAT. VAT rate columns (Пресметан ДДВ%, ДДВ%, Тарифа used for VAT) always go into vatRate, never discountPercent.
- priceExVat may correspond to labels such as Цена без ДДВ, Unit price excl. VAT, or similar.
- netAmount may correspond to labels such as Износ без ДДВ, Amount excl. VAT, or similar.
- vatRate may correspond to labels such as ДДВ%, VAT%, tax %, or similar.
- vatAmount may correspond to labels such as ДДВ, VAT amount, tax amount, or similar.
- priceInclVat may correspond to labels such as Цена со ДДВ, Unit price incl. VAT, or similar.
- totalAmount may correspond to labels such as Износ со ДДВ, Amount incl. VAT, total, line total, or similar.
- If there is only one service or one item row, return one item.
- Prefer the main billing/summary table (the one that contains net, VAT% , VAT amount and total-with-VAT columns) as the source of items, even if a more granular usage/consumption breakdown exists on later pages. Do NOT explode a single billed line such as "Месечен надомест", "Реализиран сообраќај", "Попуст" or "Месечна рата" into its underlying usage details (calls, SMS, internet MB, individual tariffs, etc.) — return it as ONE item that mirrors the main billing table row.
- Only fall back to the detailed breakdown rows when the main table does not list the billed services individually.
- When the main billing table shows columns for net, VAT%, VAT amount and total-with-VAT, fill vatRate, vatAmount, netAmount, priceInclVat / totalAmount for EVERY extracted item from that row — do not leave them null if the values are visible on the same row (including aggregated VAT rows like "Вкупно фактурирано со 18%" which apply the same rate to all lines above).
- If a single VAT rate clearly applies to all lines in the main table (e.g. a "Вкупно фактурирано со 18%" row), propagate that vatRate to each item extracted from that table.

Totals:
- summary.netAmount = subtotal excluding VAT when visible.
- summary.discountAmount = total invoice-level discount when visible.
- summary.shippingAmount = shipping, delivery, transport, postage, or similar invoice-level cost when visible.
- summary.additionalCharges = penalties, fees, installments, service fees, interest, equipment charges, or similar invoice-level extra costs when visible.
- summary.vatAmount = total VAT when visible.
- summary.totalAmount = invoice total or grand total when visible.
- summary.paidAmount = already paid, advance paid, or settled amount when visible.
- summary.amountDue = final payable amount when visible.
- If summary.totalAmount and summary.amountDue differ, store both when visible.

additionalFields:
- Store visible invoice-level fields that do not fit the schema, using original labels when possible.
- This may include order number, customer code, reference number, exemption note, contract number, delivery date, previous debt, user code, account code, comments, or other visible metadata.

Before returning:
- ensure valid JSON
- ensure all pages were considered
- ensure numbers are numeric and not quoted
- ensure supplier/customer fields are consistent
- ensure the output contains only visible data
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
            max_tokens = 4096,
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
