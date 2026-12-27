/**
 * RoutineOS Duration Calculation Utilities
 * 
 * Authoritative business logic for:
 * 1. Sleep Duration calculation from Bedtime and Wake Time
 * 2. Study Duration & Minutes calculation from Hours + optional Minutes
 * 3. Consistent data normalization for API and Frontend
 */

export interface SleepCalculationResult {
  hours: number;              // Numeric decimal hours (e.g. 8.25, 8.0)
  durationMinutes: number;    // Total minutes (e.g. 495, 480)
  formatted: string;          // Human-readable string (e.g. "8 hr 15 min (8.25 hours)")
  isValid: boolean;
  error?: string;
}

export interface StudyCalculationResult {
  totalMinutes: number;       // Total minutes (e.g. 210, 180, 90)
  totalHours: number;         // Decimal hours (e.g. 3.5, 3.0, 1.5)
  displayDuration?: string;   // Clean duration string (e.g. "1 hr 30 min", "3 hr")
  formatted: string;          // Full display string (e.g. "1 hr 30 min (90 minutes)")
  isValid: boolean;
  error?: string;
}

/**
 * Parses time strings into minutes from midnight (0 to 1439).
 * Supports:
 * - 24-hour format: "23:00", "07:00", "1:30"
 * - 12-hour format: "11:00 PM", "1:00 AM", "10:30pm"
 */
export function parseTimeToMinutes(timeStr: string): number | null {
  if (!timeStr || typeof timeStr !== "string") return null;
  const trimmed = timeStr.trim();
  if (!trimmed) return null;

  // 12-hour AM/PM format
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3].toLowerCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (period === "pm" && hours < 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  // 24-hour HH:mm format
  const h24Match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const hours = parseInt(h24Match[1], 10);
    const minutes = parseInt(h24Match[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  return null;
}

/**
 * Formats a duration in minutes into a clean human-readable and numeric string.
 * Example: 495 min -> "8 hr 15 min"
 * Example: 480 min -> "8 hr"
 */
export function formatDurationHoursMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h > 0 && m > 0) return `${h} hr ${m} min`;
  if (h > 0) return `${h} hr`;
  return `${m} min`;
}

/**
 * Automatically calculates Sleep Duration between Bedtime and Wake Time.
 * Handles overnight / midnight-crossing sleep seamlessly.
 */
export function calculateSleepDuration(
  bedtime?: string | null,
  wakeTime?: string | null
): SleepCalculationResult | null {
  if (!bedtime || !wakeTime) return null;

  const bedMin = parseTimeToMinutes(bedtime);
  const wakeMin = parseTimeToMinutes(wakeTime);

  if (bedMin === null || wakeMin === null) {
    return {
      hours: 0,
      durationMinutes: 0,
      formatted: "",
      isValid: false,
      error: "Invalid time format for bedtime or wake time.",
    };
  }

  // Same-day vs Next-day overnight calculation:
  // If wake time is earlier than or equal to bedtime, user slept overnight into following day
  let diffMinutes = wakeMin - bedMin;
  if (diffMinutes <= 0) {
    diffMinutes += 24 * 60; // Add 1440 minutes for next calendar day
  }

  const hours = Math.round((diffMinutes / 60) * 100) / 100;
  const h = Math.floor(diffMinutes / 60);
  const m = diffMinutes % 60;

  let formatted = "";
  if (h > 0 && m > 0) {
    formatted = `${h} hr ${m} min (${hours.toFixed(2)} hours)`;
  } else if (h > 0) {
    formatted = `${h} hr (${hours.toFixed(1)} hours)`;
  } else {
    formatted = `${m} min (${hours.toFixed(2)} hours)`;
  }

  // Validation
  if (diffMinutes <= 0 || diffMinutes > 24 * 60) {
    return {
      hours,
      durationMinutes: diffMinutes,
      formatted,
      isValid: false,
      error: "Calculated sleep duration must be between 0 and 24 hours.",
    };
  }

  return {
    hours,
    durationMinutes: diffMinutes,
    formatted,
    isValid: true,
  };
}

/**
 * Formats study minutes into clean display components.
 */
export function formatStudyDisplay(totalMinutes: number): { displayDuration: string; formatted: string } {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  let displayDuration = "";
  if (h > 0 && m > 0) {
    displayDuration = `${h} hr ${m} min`;
  } else if (h > 0) {
    displayDuration = `${h} hr`;
  } else if (m > 0) {
    displayDuration = `${m} min`;
  } else {
    displayDuration = "0 min";
  }

  let formatted = "";
  if (totalMinutes === 0) {
    formatted = "0 min (0 minutes)";
  } else if (h > 0 && m > 0) {
    formatted = `${h} hr ${m} min (${totalMinutes} minutes)`;
  } else if (h > 0) {
    formatted = `${h} hr (${totalMinutes} minutes)`;
  } else {
    formatted = `${m} min (${totalMinutes} minutes)`;
  }

  return { displayDuration, formatted };
}

/**
 * Parses a flexible single Study Duration input into normalized minutes and hours.
 * 
 * Supported formats:
 * 1. Dot / Colon notation (H.MM or H:MM):
 *    - "1.30" -> 1 hr 30 min (90 min, 1.5 hrs)
 *    - "2.15" -> 2 hr 15 min (135 min, 2.25 hrs)
 *    - "0.45" -> 45 min (45 min, 0.75 hrs)
 *    - "4.30" -> 4 hr 30 min (270 min, 4.5 hrs)
 *    - Validation: minutes component must be 0-59. (e.g. 1.60, 2.75, 4.99 rejected).
 * 2. Explicit minute notations:
 *    - "90 min", "90m", "120 min", "45 min", "150 min", "90 minutes"
 * 3. Plain integer:
 *    - "3" -> 3 hr (180 min, 3.0 hrs)
 *    - "5" -> 5 hr (300 min, 5.0 hrs)
 *    - Plain numbers > 24 (e.g. "90") are rejected with a helpful prompt to use "90 min".
 * 4. Composite notations:
 *    - "1 hr 30 min", "2h 15m", "1 hr", "3h"
 */
export function parseStudyDurationInput(
  input?: string | number | null
): StudyCalculationResult | null {
  if (input === undefined || input === null) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  // Reject negative values
  if (raw.startsWith("-") || raw.includes("-")) {
    return {
      totalMinutes: 0,
      totalHours: 0,
      displayDuration: "",
      formatted: "",
      isValid: false,
      error: "Study duration cannot be negative.",
    };
  }

  // 1. Explicit minute format: "90 min", "90m", "120 min", "45 min", "150 min", "90 minutes", "90 mins"
  const minuteMatch = raw.match(/^(\d+)\s*(?:min|mins|minute|minutes|m)$/i);
  if (minuteMatch) {
    const totalMinutes = parseInt(minuteMatch[1], 10);
    if (totalMinutes > 24 * 60) {
      return {
        totalMinutes,
        totalHours: Math.round((totalMinutes / 60) * 100) / 100,
        displayDuration: "",
        formatted: "",
        isValid: false,
        error: "Study duration cannot exceed 24 hours (1440 minutes).",
      };
    }
    const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
    const { displayDuration, formatted } = formatStudyDisplay(totalMinutes);
    return { totalMinutes, totalHours, displayDuration, formatted, isValid: true };
  }

  // 2. Composite notation: "1 hr 30 min", "1h 30m", "1 hr", "2 hours", "3h"
  const compositeMatch = raw.match(/^(\d+)\s*(?:hr|hrs|hour|hours|h)(?:\s*(\d+)\s*(?:min|mins|minute|minutes|m)?)?$/i);
  if (compositeMatch) {
    const h = parseInt(compositeMatch[1], 10);
    const m = compositeMatch[2] ? parseInt(compositeMatch[2], 10) : 0;
    if (m >= 60) {
      return {
        totalMinutes: 0,
        totalHours: 0,
        displayDuration: "",
        formatted: "",
        isValid: false,
        error: "Minutes component must be between 0 and 59.",
      };
    }
    const totalMinutes = h * 60 + m;
    if (totalMinutes > 24 * 60) {
      return {
        totalMinutes,
        totalHours: Math.round((totalMinutes / 60) * 100) / 100,
        displayDuration: "",
        formatted: "",
        isValid: false,
        error: "Study duration cannot exceed 24 hours.",
      };
    }
    const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
    const { displayDuration, formatted } = formatStudyDisplay(totalMinutes);
    return { totalMinutes, totalHours, displayDuration, formatted, isValid: true };
  }

  // 3. Dot or Colon notation: "1.30", "2.15", "0.45", "4.30", "1:30", "0:45", "1.00", "0.30"
  const dotColonMatch = raw.match(/^(\d+)[.:](\d{1,2})$/);
  if (dotColonMatch) {
    const h = parseInt(dotColonMatch[1], 10);
    const mStr = dotColonMatch[2];
    const m = parseInt(mStr, 10);

    if (m >= 60) {
      return {
        totalMinutes: 0,
        totalHours: 0,
        displayDuration: "",
        formatted: "",
        isValid: false,
        error: `Minutes component in ${h}.${mStr} must be between 0 and 59 (e.g. 1.30 for 1 hr 30 min).`,
      };
    }

    const totalMinutes = h * 60 + m;
    if (totalMinutes > 24 * 60) {
      return {
        totalMinutes,
        totalHours: Math.round((totalMinutes / 60) * 100) / 100,
        displayDuration: "",
        formatted: "",
        isValid: false,
        error: "Study duration cannot exceed 24 hours.",
      };
    }

    const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
    const { displayDuration, formatted } = formatStudyDisplay(totalMinutes);
    return { totalMinutes, totalHours, displayDuration, formatted, isValid: true };
  }

  // 4. Plain integer hours: "3", "5", "0", "1"
  const integerMatch = raw.match(/^(\d+)$/);
  if (integerMatch) {
    const h = parseInt(integerMatch[1], 10);
    if (h > 24) {
      return {
        totalMinutes: 0,
        totalHours: 0,
        displayDuration: "",
        formatted: "",
        isValid: false,
        error: `Study duration cannot exceed 24 hours. If you meant minutes, please enter "${h} min".`,
      };
    }
    const totalMinutes = h * 60;
    const totalHours = h;
    const { displayDuration, formatted } = formatStudyDisplay(totalMinutes);
    return { totalMinutes, totalHours, displayDuration, formatted, isValid: true };
  }

  // 5. Unrecognized format
  return {
    totalMinutes: 0,
    totalHours: 0,
    displayDuration: "",
    formatted: "",
    isValid: false,
    error: "Invalid study duration format. Use e.g. 1.30 (1h 30m), 90 min, or 3 (3 hrs).",
  };
}

/**
 * Automatically calculates total Study Duration and Minutes from Hours + optional Minutes
 * or a single duration string.
 */
export function calculateStudyDuration(
  hours?: number | string | null,
  minutes?: number | string | null
): StudyCalculationResult | null {
  const hasHours = hours !== undefined && hours !== null && String(hours).trim() !== "";
  const hasMinutes = minutes !== undefined && minutes !== null && String(minutes).trim() !== "";

  if (!hasHours && !hasMinutes) {
    return null;
  }

  // If only a single input is passed (or minutes is blank), use the flexible single input parser
  if (hasHours && !hasMinutes) {
    return typeof hours === "number" && Number.isFinite(hours) && hours >= 0 && hours <= 24
      ? parseStudyDurationInput(String(Math.round(hours * 60)) + " min")
      : parseStudyDurationInput(hours);
  }

  // Legacy two-field calculation (hours + minutes)
  const h = hasHours ? parseFloat(String(hours)) : 0;
  const m = hasMinutes ? parseInt(String(minutes), 10) : 0;

  if (isNaN(h) || isNaN(m)) {
    return {
      totalMinutes: 0,
      totalHours: 0,
      displayDuration: "",
      formatted: "",
      isValid: false,
      error: "Invalid numeric input for study duration.",
    };
  }

  if (h < 0 || h > 24) {
    return {
      totalMinutes: 0,
      totalHours: 0,
      displayDuration: "",
      formatted: "",
      isValid: false,
      error: "Study hours must be between 0 and 24.",
    };
  }

  if (m < 0 || m > 59) {
    return {
      totalMinutes: 0,
      totalHours: 0,
      displayDuration: "",
      formatted: "",
      isValid: false,
      error: "Study minutes must be between 0 and 59.",
    };
  }

  const totalMinutes = Math.round(h * 60) + m;
  const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
  const { displayDuration, formatted } = formatStudyDisplay(totalMinutes);

  return {
    totalMinutes,
    totalHours,
    displayDuration,
    formatted,
    isValid: true,
  };
}

/**
 * Parses existing stored routine study values (for editing).
 * Example: 210 minutes -> durationInput: "3 hr 30 min", dotNotation: "3.30"
 */
export function parseExistingStudy(
  studyMinutes?: number | null,
  studyHours?: number | null
): {
  durationInput: string;
  dotNotation: string;
  hours: string;
  minutes: string;
  totalMinutes: number;
  formatted: string;
} {
  const m = studyMinutes !== null && studyMinutes !== undefined ? Number(studyMinutes) : null;
  const h = studyHours !== null && studyHours !== undefined ? Number(studyHours) : null;

  if (m === null && h === null) {
    return { durationInput: "", dotNotation: "", hours: "", minutes: "", totalMinutes: 0, formatted: "" };
  }

  const totalMinutes = Math.round(getActualStudyHours({studyHours:h,studyMinutes:m})*60);

  if (totalMinutes === 0) {
    const isZero = m === 0 || h === 0;
    return {
      durationInput: isZero ? "0" : "",
      dotNotation: isZero ? "0" : "",
      hours: isZero ? "0" : "",
      minutes: "",
      totalMinutes: 0,
      formatted: isZero ? "0 min" : "",
    };
  }

  const hoursPart = Math.floor(totalMinutes / 60);
  const minutesPart = totalMinutes % 60;

  const durationInput =
    hoursPart > 0 && minutesPart > 0
      ? `${hoursPart} hr ${minutesPart} min`
      : hoursPart > 0
      ? `${hoursPart} hr`
      : `${minutesPart} min`;

  const dotNotation =
    hoursPart > 0 && minutesPart > 0
      ? `${hoursPart}.${minutesPart < 10 ? "0" : ""}${minutesPart}`
      : hoursPart > 0
      ? `${hoursPart}`
      : `0.${minutesPart < 10 ? "0" : ""}${minutesPart}`;

  const hoursStr = hoursPart > 0 ? String(hoursPart) : "0";
  const minutesStr = minutesPart > 0 ? String(minutesPart) : "";

  const { formatted } = formatStudyDisplay(totalMinutes);

  return {
    durationInput,
    dotNotation,
    hours: hoursStr,
    minutes: minutesStr,
    totalMinutes,
    formatted,
  };
}

/**
 * Computes authoritative actual study duration in hours for analytics and scoring.
 * Works consistently across synchronized records, historical records, and legacy unsynchronized records.
 */
export function getActualStudyHours(routine: {
  studyHours?: number | null;
  studyMinutes?: number | null;
}): number {
  const h = routine.studyHours !== null && routine.studyHours !== undefined ? Number(routine.studyHours) : null;
  const m = routine.studyMinutes !== null && routine.studyMinutes !== undefined ? Number(routine.studyMinutes) : null;

  if (h === null && m === null) return 0;
  if (h === null) return Math.round((m! / 60) * 100) / 100;
  if (m === null) return h;

  // If already synchronized or within rounding tolerance (e.g. h = 3.5, m = 210, or h = 1.0, m = 60)
  if (Math.abs(h - m / 60) < 0.01) {
    return h;
  }
  // If m >= 60, m represents total minutes
  if (m >= 60) {
    return Math.round((m / 60) * 100) / 100;
  }
  // Legacy unsynchronized: h was whole hours and m was remainder minutes (e.g. h = 3, m = 30)
  return Math.round((h + m / 60) * 100) / 100;
}
