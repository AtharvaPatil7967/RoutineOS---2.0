import {
  calculateSleepDuration,
  calculateStudyDuration,
  parseExistingStudy,
  getActualStudyHours,
} from "../src/lib/durationUtils";

console.log("=== RUNNING UNIT TESTS FOR DURATION CALCULATIONS ===");
let passed = 0;
let failed = 0;

function assert(name: string, condition: boolean, details?: string) {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} ${details ? `(${details})` : ""}`);
    failed++;
  }
}

// -------------------------------------------------------------
// 1. SLEEP DURATION TESTS
// -------------------------------------------------------------
console.log("\n--- Sleep Duration Tests ---");

// Test 1: 1:00 AM -> 9:00 AM = 8.0 hrs
const s1 = calculateSleepDuration("1:00 AM", "9:00 AM");
assert("Sleep 1:00 AM -> 9:00 AM = 8.0 hrs", s1?.hours === 8.0 && s1?.isValid === true, `Got ${s1?.hours}`);

// Test 2: 11:00 PM -> 7:00 AM = 8.0 hrs (crosses midnight)
const s2 = calculateSleepDuration("11:00 PM", "7:00 AM");
assert("Sleep 11:00 PM -> 7:00 AM = 8.0 hrs (cross midnight)", s2?.hours === 8.0 && s2?.isValid === true, `Got ${s2?.hours}`);

// Test 3: 10:30 PM -> 6:45 AM = 8.25 hrs (8 hr 15 min)
const s3 = calculateSleepDuration("10:30 PM", "6:45 AM");
assert(
  "Sleep 10:30 PM -> 6:45 AM = 8.25 hrs (8 hr 15 min)",
  s3?.hours === 8.25 && s3?.durationMinutes === 495 && s3?.isValid === true,
  `Got ${s3?.hours} hrs, ${s3?.durationMinutes} min`
);

// Test 4: 12:00 AM -> 8:00 AM = 8.0 hrs
const s4 = calculateSleepDuration("12:00 AM", "8:00 AM");
assert("Sleep 12:00 AM -> 8:00 AM = 8.0 hrs", s4?.hours === 8.0 && s4?.isValid === true, `Got ${s4?.hours}`);

// Test 5: 12:30 AM -> 8:15 AM = 7.75 hrs (7 hr 45 min)
const s5 = calculateSleepDuration("12:30 AM", "8:15 AM");
assert(
  "Sleep 12:30 AM -> 8:15 AM = 7.75 hrs (7 hr 45 min)",
  s5?.hours === 7.75 && s5?.durationMinutes === 465 && s5?.isValid === true,
  `Got ${s5?.hours} hrs, ${s5?.durationMinutes} min`
);

// Test 6: 24-hour time inputs (from HTML input type="time")
const s6 = calculateSleepDuration("23:00", "07:00");
assert("Sleep 23:00 -> 07:00 = 8.0 hrs (24h format)", s6?.hours === 8.0 && s6?.isValid === true);

const s7 = calculateSleepDuration("01:00", "09:00");
assert("Sleep 01:00 -> 09:00 = 8.0 hrs (24h format)", s7?.hours === 8.0 && s7?.isValid === true);

const s8 = calculateSleepDuration("22:30", "06:45");
assert("Sleep 22:30 -> 06:45 = 8.25 hrs (24h format)", s8?.hours === 8.25 && s8?.isValid === true);

const s9 = calculateSleepDuration("00:30", "08:15");
assert("Sleep 00:30 -> 08:15 = 7.75 hrs (24h format)", s9?.hours === 7.75 && s9?.isValid === true);

// Test 10: Missing bedtime or wake time returns null
assert("Missing bedtime returns null", calculateSleepDuration("", "08:00") === null);
assert("Missing wake time returns null", calculateSleepDuration("23:00", "") === null);
assert("Both missing returns null", calculateSleepDuration(null, null) === null);

// Test 11: Invalid format handled safely
const sInvalid = calculateSleepDuration("invalid", "08:00");
assert("Invalid time handled safely", sInvalid?.isValid === false);

// -------------------------------------------------------------
// 2. STUDY DURATION TESTS
// -------------------------------------------------------------
console.log("\n--- Study Duration Tests ---");

// Test 1: 3 hr + blank = 180 min
const st1 = calculateStudyDuration(3, "");
assert("Study 3 hr + blank = 180 min", st1?.totalMinutes === 180 && st1?.totalHours === 3.0, `Got ${st1?.totalMinutes}`);

// Test 2: 3 hr + 30 min = 210 min
const st2 = calculateStudyDuration(3, 30);
assert("Study 3 hr + 30 min = 210 min", st2?.totalMinutes === 210 && st2?.totalHours === 3.5, `Got ${st2?.totalMinutes}`);

// Test 3: 1 hr + 15 min = 75 min
const st3 = calculateStudyDuration(1, 15);
assert("Study 1 hr + 15 min = 75 min", st3?.totalMinutes === 75 && st3?.totalHours === 1.25, `Got ${st3?.totalMinutes}`);

// Test 4: 0 hr + 45 min = 45 min
const st4 = calculateStudyDuration(0, 45);
assert("Study 0 hr + 45 min = 45 min", st4?.totalMinutes === 45 && st4?.totalHours === 0.75, `Got ${st4?.totalMinutes}`);

// Test 5: 0 hr + 0 min = 0 min
const st5 = calculateStudyDuration(0, 0);
assert("Study 0 hr + 0 min = 0 min", st5?.totalMinutes === 0 && st5?.totalHours === 0, `Got ${st5?.totalMinutes}`);

// Test 6: Decimal hours input: 3.5 hr + blank = 210 min (not 3 hr 5 min)
const st6 = calculateStudyDuration(3.5, "");
assert("Study 3.5 hr + blank = 210 min (not 3 hr 5 min)", st6?.totalMinutes === 210 && st6?.totalHours === 3.5, `Got ${st6?.totalMinutes}`);

// Test 7: Out of bounds validation
const stInvalidHours = calculateStudyDuration(25, 0);
assert("Hours > 24 is invalid", stInvalidHours?.isValid === false);

const stInvalidMinutes = calculateStudyDuration(2, 60);
assert("Minutes >= 60 is invalid", stInvalidMinutes?.isValid === false);

const stNegative = calculateStudyDuration(-1, 0);
assert("Negative hours is invalid", stNegative?.isValid === false);

// -------------------------------------------------------------
// 3. EDITING EXISTING STUDY TESTS (Section 6)
// -------------------------------------------------------------
console.log("\n--- Editing Existing Study Tests ---");

// Test: 210 minutes -> Hours: 3, Minutes: 30
const edit1 = parseExistingStudy(210);
assert("Parse existing 210 min -> 3 hr 30 min", edit1.hours === "3" && edit1.minutes === "30", `Got ${edit1.hours}h ${edit1.minutes}m`);

// Test: 180 minutes -> Hours: 3, Minutes: ""
const edit2 = parseExistingStudy(180);
assert("Parse existing 180 min -> 3 hr", edit2.hours === "3" && edit2.minutes === "", `Got ${edit2.hours}h ${edit2.minutes}m`);

// Test: 75 minutes -> Hours: 1, Minutes: 15
const edit3 = parseExistingStudy(75);
assert("Parse existing 75 min -> 1 hr 15 min", edit3.hours === "1" && edit3.minutes === "15", `Got ${edit3.hours}h ${edit3.minutes}m`);

// Test: 45 minutes -> Hours: 0, Minutes: 45
const edit4 = parseExistingStudy(45);
assert("Parse existing 45 min -> 0 hr 45 min", edit4.hours === "0" && edit4.minutes === "45", `Got ${edit4.hours}h ${edit4.minutes}m`);

// -------------------------------------------------------------
// 4. ACTUAL STUDY HOURS FOR SCORING & ANALYTICS
// -------------------------------------------------------------
console.log("\n--- Actual Study Hours Tests ---");

// Historical record: studyHours = 1, studyMinutes = 60 -> 1.0 hr (no doubling)
const ash1 = getActualStudyHours({ studyHours: 1, studyMinutes: 60 });
assert("Historical record (1h, 60m) returns 1.0 hr (no doubling)", ash1 === 1.0, `Got ${ash1}`);

// Historical record: studyHours = 2, studyMinutes = 120 -> 2.0 hr
const ash2 = getActualStudyHours({ studyHours: 2, studyMinutes: 120 });
assert("Historical record (2h, 120m) returns 2.0 hr", ash2 === 2.0, `Got ${ash2}`);

// Synchronized record: studyHours = 3.5, studyMinutes = 210 -> 3.5 hr
const ash3 = getActualStudyHours({ studyHours: 3.5, studyMinutes: 210 });
assert("Synchronized record (3.5h, 210m) returns 3.5 hr", ash3 === 3.5, `Got ${ash3}`);

// Legacy record: studyHours = 3, studyMinutes = 30 -> 3.5 hr
const ash4 = getActualStudyHours({ studyHours: 3, studyMinutes: 30 });
assert("Legacy record (3h, 30m) returns 3.5 hr", ash4 === 3.5, `Got ${ash4}`);

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
