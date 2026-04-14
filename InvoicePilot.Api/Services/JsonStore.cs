using System.Text.Json;

namespace InvoicePilot.Api.Services;

public class JsonStore<T>
{
    private readonly string _filePath;
    private readonly object _lock = new();
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true,
    };

    public JsonStore(string filePath)
    {
        _filePath = filePath;
        var dir = Path.GetDirectoryName(filePath);
        if (!string.IsNullOrEmpty(dir))
            Directory.CreateDirectory(dir);
    }

    public bool Exists() => File.Exists(_filePath);

    public List<T> Load()
    {
        lock (_lock)
        {
            if (!File.Exists(_filePath)) return new List<T>();
            var json = File.ReadAllText(_filePath);
            if (string.IsNullOrWhiteSpace(json)) return new List<T>();
            try
            {
                return JsonSerializer.Deserialize<List<T>>(json, Options) ?? new List<T>();
            }
            catch
            {
                return new List<T>();
            }
        }
    }

    public void Save(IEnumerable<T> items)
    {
        lock (_lock)
        {
            var json = JsonSerializer.Serialize(items, Options);
            var tmp = _filePath + ".tmp";
            File.WriteAllText(tmp, json);
            if (File.Exists(_filePath)) File.Delete(_filePath);
            File.Move(tmp, _filePath);
        }
    }
}

public static class DataPaths
{
    public static string GetDataDir(IWebHostEnvironment env)
    {
        var configured = Environment.GetEnvironmentVariable("DATA_DIR");
        var dir = !string.IsNullOrWhiteSpace(configured)
            ? configured
            : Path.Combine(env.ContentRootPath, "data");
        Directory.CreateDirectory(dir);
        return dir;
    }

    public static string GetUploadsDir(IWebHostEnvironment env)
    {
        var dir = Path.Combine(GetDataDir(env), "uploads");
        Directory.CreateDirectory(dir);
        return dir;
    }
}
