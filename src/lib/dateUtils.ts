/**
 * Timezone-safe date utilities for RoutineOS.
 * Ensures consistent YYYY-MM-DD formatting without unexpected UTC date rollovers.
 */

/**
 * Returns a YYYY-MM-DD string formatted in the user's local timezone.
 * Avoids `.toISOString().split("T")[0]` which converts to UTC and can shift dates across midnight.
 */
export function getLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local Date object set to local midnight.
 * Calling `new Date("YYYY-MM-DD")` treats input as UTC, which shifts backwards in timezones west of GMT.
 */
export function parseLocalDate(dateStr: string): Date {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return new Date();
  }
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  return new Date(parseInt(yearStr, 10), parseInt(monthStr, 10) - 1, parseInt(dayStr, 10));
}

/**
 * Formats a YYYY-MM-DD string into a human-readable display string without UTC distortion.
 * Example: "Saturday, September 12, 2026"
 */
export function formatDisplayDate(
  dateStr: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }
): string {
  try {
    const d = parseLocalDate(dateStr);
    return d.toLocaleDateString("en-US", options);
  } catch {
    return dateStr;
  }
}

/**
 * Gets tomorrow's date string in YYYY-MM-DD in local timezone.
 */
export function getTomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getLocalDateString(d);
}

/**
 * Gets the day of week name (e.g. "Monday", "Tuesday") for a YYYY-MM-DD date in local time.
 */
export function getLocalDayOfWeek(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString("en-US", { weekday: "long" });
}
