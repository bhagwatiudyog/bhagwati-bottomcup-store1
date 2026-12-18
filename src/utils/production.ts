import { ProductionLog } from "../types";

/**
 * Total finished output (MT) across all 3 production groups for a single log.
 */
export function getFinishedOutput(log: Pick<ProductionLog, "line1" | "line2" | "line3">): number {
  return (Number(log.line1) || 0) + (Number(log.line2) || 0) + (Number(log.line3) || 0);
}

/**
 * Calculates raw material consumed (MT) for a production log.
 * Priority:
 * 1. Explicit actual `rawConsumed` if > 0
 * 2. Explicit `yieldPercent` (0 < y <= 100) -> finished / (y / 100)
 * 3. Default 50% yield (2.0x conversion ratio)
 */
export function getRawConsumedForRun(
  log: Pick<ProductionLog, "line1" | "line2" | "line3" | "rawConsumed" | "yieldPercent">
): number {
  const finished = getFinishedOutput(log);
  if (log.rawConsumed !== undefined && log.rawConsumed !== null && !isNaN(log.rawConsumed) && log.rawConsumed > 0) {
    return log.rawConsumed;
  }
  if (
    log.yieldPercent !== undefined &&
    log.yieldPercent !== null &&
    !isNaN(log.yieldPercent) &&
    log.yieldPercent > 0 &&
    log.yieldPercent <= 100
  ) {
    return finished / (log.yieldPercent / 100);
  }
  return finished * 2.0;
}

/**
 * Calculates effective yield percentage (0-100) for a production log.
 */
export function getEffectiveYieldPercent(
  log: Pick<ProductionLog, "line1" | "line2" | "line3" | "rawConsumed" | "yieldPercent">
): number {
  const finished = getFinishedOutput(log);
  const raw = getRawConsumedForRun(log);
  if (raw > 0 && finished > 0) {
    return (finished / raw) * 100;
  }
  if (log.yieldPercent && log.yieldPercent > 0 && log.yieldPercent <= 100) {
    return log.yieldPercent;
  }
  return 50;
}

/**
 * Calculates industrial scrap generated (MT) for a production log.
 */
export function getScrapForRun(
  log: Pick<ProductionLog, "line1" | "line2" | "line3" | "rawConsumed" | "yieldPercent">
): number {
  const finished = getFinishedOutput(log);
  const raw = getRawConsumedForRun(log);
  return Math.max(0, raw - finished);
}

/**
 * Parses YYYY-MM-DD into a local Date at midnight to avoid UTC offset issues.
 */
export function parseISODateLocal(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec((dateStr || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  d.setHours(0, 0, 0, 0);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Formats a local Date as YYYY-MM-DD.
 */
export function formatLocalISO(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Computes average daily raw material consumption (MT/day) over an actual
 * 7-calendar-day window ending on the latest production log date.
 * If total log history spans fewer than 7 calendar days, averages over the actual calendar span.
 */
export function computeCalendar7DayBurnRate(logs: ProductionLog[]): {
  avgDailyConsumption: number;
  windowDays: number;
  windowStart: string | null;
  windowEnd: string | null;
  rawInWindow: number;
} {
  if (!logs || logs.length === 0) {
    return {
      avgDailyConsumption: 0,
      windowDays: 0,
      windowStart: null,
      windowEnd: null,
      rawInWindow: 0,
    };
  }

  const validDated = logs
    .map((log) => ({ log, dateObj: parseISODateLocal(log.date) }))
    .filter((entry): entry is { log: ProductionLog; dateObj: Date } => entry.dateObj !== null)
    .sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

  if (validDated.length === 0) {
    return {
      avgDailyConsumption: 0,
      windowDays: 0,
      windowStart: null,
      windowEnd: null,
      rawInWindow: 0,
    };
  }

  const earliestDate = validDated[0].dateObj;
  const latestDate = validDated[validDated.length - 1].dateObj;
  const latestStr = formatLocalISO(latestDate);

  const windowStartDate = new Date(latestDate.getFullYear(), latestDate.getMonth(), latestDate.getDate() - 6);
  const windowStartStr = formatLocalISO(windowStartDate);

  const totalSpanDays =
    Math.round((latestDate.getTime() - earliestDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const windowDays = Math.max(1, Math.min(7, totalSpanDays));

  const rawInWindow = validDated
    .filter(({ log }) => log.date >= windowStartStr && log.date <= latestStr)
    .reduce((sum, { log }) => sum + getRawConsumedForRun(log), 0);

  return {
    avgDailyConsumption: rawInWindow / windowDays,
    windowDays,
    windowStart: windowStartStr,
    windowEnd: latestStr,
    rawInWindow,
  };
}
