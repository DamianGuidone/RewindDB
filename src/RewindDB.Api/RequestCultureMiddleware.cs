using System.Globalization;

namespace RewindDB.Api;

/// <summary>
/// Establece la cultura del request desde ?culture= o Accept-Language.
/// Sólo se aceptan es-AR/es y en; cualquier otro valor cae a es-AR.
/// CurrentUICulture es AsyncLocal, por lo que requests concurrentes no se mezclan.
/// </summary>
public sealed class RequestCultureMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var requested = context.Request.Query["culture"].FirstOrDefault()
            ?? context.Request.Headers.AcceptLanguage.FirstOrDefault()?.Split(',')[0].Split(';')[0];

        var name = requested?.Trim().ToLowerInvariant() switch
        {
            "en" or "en-us" or "en-gb" => "en",
            "es" or "es-ar" or "es-es" => "es-AR",
            _ => "es-AR",
        };

        var culture = new CultureInfo(name);
        CultureInfo.CurrentCulture = culture;
        CultureInfo.CurrentUICulture = culture;
        await next(context);
    }
}
