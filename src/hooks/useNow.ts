/**
 * A `Date` that refreshes on an interval so countdowns ("in 3 days") stay
 * correct without every card owning its own timer.
 *
 * The default 60s cadence is enough for day/hour granularity and costs
 * essentially nothing.
 */

import { useEffect, useState } from 'react';

export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
