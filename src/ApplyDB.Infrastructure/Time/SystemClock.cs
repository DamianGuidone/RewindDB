using ApplyDB.Domain.Ports;

namespace ApplyDB.Infrastructure.Time;

public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}
