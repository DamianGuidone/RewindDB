using RewindDB.Application.Services;

namespace RewindDB.Api;

/// <summary>
/// Barre periódicamente los trials inactivos. El cierre de pestaña no es fiable
/// (beforeunload), así que el TTL del servidor es la red de seguridad (UC-03 Fase 3).
/// </summary>
public sealed class TrialExpiryWorker : BackgroundService
{
    private readonly TrialService _trials;
    private readonly ILogger<TrialExpiryWorker> _logger;
    private readonly TimeSpan _sweep;
    private readonly TimeSpan _idleTimeout;

    public TrialExpiryWorker(
        TrialService trials,
        IConfiguration configuration,
        ILogger<TrialExpiryWorker> logger)
        : this(
            trials,
            logger,
            TimeSpan.FromSeconds(configuration.GetValue("RewindDB:TrialSweepSeconds", 30)),
            TimeSpan.FromMinutes(configuration.GetValue("RewindDB:TrialIdleMinutes", 5)))
    {
    }

    public TrialExpiryWorker(
        TrialService trials,
        ILogger<TrialExpiryWorker> logger,
        TimeSpan sweep,
        TimeSpan idleTimeout)
    {
        _trials = trials;
        _logger = logger;
        _sweep = sweep;
        _idleTimeout = idleTimeout;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(_sweep);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                var expired = await _trials.ExpireIdleAsync(_idleTimeout, stoppingToken);
                if (expired > 0)
                    _logger.LogInformation("Se revirtieron {Count} pruebas inactivas.", expired);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error al barrer pruebas inactivas.");
            }
        }
    }
}
