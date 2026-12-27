import { parseStudyDurationInput, parseExistingStudy, getActualStudyHours } from "../src/lib/durationUtils";

interface TestCase {
  input: string | number;
  expectedValid: boolean;
  expectedMinutes?: number;
  expectedHours?: number;
  expectedDisplayDuration?: string;
  expectedFormatted?: string;
  expectedErrorContains?: string;
}

const testCases: TestCase[] = [
  // 1. User Prompt Required Test Cases
  {
    input: "1.30",
    expectedValid: true,
    expectedMinutes: 90,
    expectedHours: 1.5,
    expectedDisplayDuration: "1 hr 30 min",
    expectedFormatted: "1 hr 30 min (90 minutes)",
  },
  {
    input: "2.15",
    expectedValid: true,
    expectedMinutes: 135,
    expectedHours: 2.25,
    expectedDisplayDuration: "2 hr 15 min",
    expectedFormatted: "2 hr 15 min (135 minutes)",
  },
  {
    input: "0.45",
    expectedValid: true,
    expectedMinutes: 45,
    expectedHours: 0.75,
    expectedDisplayDuration: "45 min",
    expectedFormatted: "45 min (45 minutes)",
  },
  {
    input: "3",
    expectedValid: true,
    expectedMinutes: 180,
    expectedHours: 3.0,
    expectedDisplayDuration: "3 hr",
    expectedFormatted: "3 hr (180 minutes)",
  },
  {
    input: "4.30",
    expectedValid: true,
    expectedMinutes: 270,
    expectedHours: 4.5,
    expectedDisplayDuration: "4 hr 30 min",
    expectedFormatted: "4 hr 30 min (270 minutes)",
  },
  {
    input: "90 min",
    expectedValid: true,
    expectedMinutes: 90,
    expectedHours: 1.5,
    expectedDisplayDuration: "1 hr 30 min",
    expectedFormatted: "1 hr 30 min (90 minutes)",
  },
  {
    input: "120 min",
    expectedValid: true,
    expectedMinutes: 120,
    expectedHours: 2.0,
    expectedDisplayDuration: "2 hr",
    expectedFormatted: "2 hr (120 minutes)",
  },
  {
    input: "45 min",
    expectedValid: true,
    expectedMinutes: 45,
    expectedHours: 0.75,
    expectedDisplayDuration: "45 min",
    expectedFormatted: "45 min (45 minutes)",
  },
  {
    input: "150 min",
    expectedValid: true,
    expectedMinutes: 150,
    expectedHours: 2.5,
    expectedDisplayDuration: "2 hr 30 min",
    expectedFormatted: "2 hr 30 min (150 minutes)",
  },
  {
    input: "90m",
    expectedValid: true,
    expectedMinutes: 90,
    expectedHours: 1.5,
    expectedDisplayDuration: "1 hr 30 min",
    expectedFormatted: "1 hr 30 min (90 minutes)",
  },
  {
    input: "1:30",
    expectedValid: true,
    expectedMinutes: 90,
    expectedHours: 1.5,
    expectedDisplayDuration: "1 hr 30 min",
    expectedFormatted: "1 hr 30 min (90 minutes)",
  },
  {
    input: "1.00",
    expectedValid: true,
    expectedMinutes: 60,
    expectedHours: 1.0,
    expectedDisplayDuration: "1 hr",
    expectedFormatted: "1 hr (60 minutes)",
  },
  {
    input: "0.30",
    expectedValid: true,
    expectedMinutes: 30,
    expectedHours: 0.5,
    expectedDisplayDuration: "30 min",
    expectedFormatted: "30 min (30 minutes)",
  },
  {
    input: "0",
    expectedValid: true,
    expectedMinutes: 0,
    expectedHours: 0.0,
    expectedDisplayDuration: "0 min",
    expectedFormatted: "0 min (0 minutes)",
  },
  {
    input: "1 hr 30 min",
    expectedValid: true,
    expectedMinutes: 90,
    expectedHours: 1.5,
    expectedDisplayDuration: "1 hr 30 min",
    expectedFormatted: "1 hr 30 min (90 minutes)",
  },

  // 2. Invalid Cases from User Prompt
  {
    input: "1.60",
    expectedValid: false,
    expectedErrorContains: "between 0 and 59",
  },
  {
    input: "2.75",
    expectedValid: false,
    expectedErrorContains: "between 0 and 59",
  },
  {
    input: "4.99",
    expectedValid: false,
    expectedErrorContains: "between 0 and 59",
  },
  {
    input: "-1",
    expectedValid: false,
    expectedErrorContains: "cannot be negative",
  },
  {
    input: "90",
    expectedValid: false,
    expectedErrorContains: "cannot exceed 24 hours",
  },
];

console.log("=== RUNNING STUDY DURATION INPUT TESTS ===\n");
let passed = 0;
let failed = 0;

for (const tc of testCases) {
  const res = parseStudyDurationInput(tc.input);

  if (!res) {
    console.error(`[FAIL] Input "${tc.input}" returned null!`);
    failed++;
    continue;
  }

  let testOk = true;

  if (res.isValid !== tc.expectedValid) {
    console.error(`[FAIL] Input "${tc.input}": expected isValid=${tc.expectedValid}, got ${res.isValid} (error: ${res.error})`);
    testOk = false;
  }

  if (tc.expectedValid) {
    if (res.totalMinutes !== tc.expectedMinutes) {
      console.error(`[FAIL] Input "${tc.input}": expected minutes=${tc.expectedMinutes}, got ${res.totalMinutes}`);
      testOk = false;
    }
    if (res.totalHours !== tc.expectedHours) {
      console.error(`[FAIL] Input "${tc.input}": expected hours=${tc.expectedHours}, got ${res.totalHours}`);
      testOk = false;
    }
    if (tc.expectedDisplayDuration && res.displayDuration !== tc.expectedDisplayDuration) {
      console.error(`[FAIL] Input "${tc.input}": expected displayDuration="${tc.expectedDisplayDuration}", got "${res.displayDuration}"`);
      testOk = false;
    }
    if (tc.expectedFormatted && res.formatted !== tc.expectedFormatted) {
      console.error(`[FAIL] Input "${tc.input}": expected formatted="${tc.expectedFormatted}", got "${res.formatted}"`);
      testOk = false;
    }
  } else {
    if (tc.expectedErrorContains && (!res.error || !res.error.toLowerCase().includes(tc.expectedErrorContains.toLowerCase()))) {
      console.error(`[FAIL] Input "${tc.input}": expected error containing "${tc.expectedErrorContains}", got "${res.error}"`);
      testOk = false;
    }
  }

  if (testOk) {
    passed++;
    console.log(`[PASS] "${tc.input}" -> ${tc.expectedValid ? `${res.displayDuration} (${res.totalMinutes} min, ${res.totalHours} hrs)` : `[VALIDATION ERROR] ${res.error}`}`);
  } else {
    failed++;
  }
}

// Test parseExistingStudy
console.log("\n=== TESTING parseExistingStudy (EDIT FLOW) ===");
const edit90 = parseExistingStudy(90, 1.5);
console.log("Existing 90m -> durationInput:", edit90.durationInput, "| dotNotation:", edit90.dotNotation);
if (edit90.durationInput === "1 hr 30 min" && edit90.totalMinutes === 90) {
  passed++;
  console.log("[PASS] parseExistingStudy(90, 1.5) works correctly.");
} else {
  failed++;
  console.error("[FAIL] parseExistingStudy(90, 1.5) output:", edit90);
}

const edit210 = parseExistingStudy(210, 3.5);
console.log("Existing 210m -> durationInput:", edit210.durationInput, "| dotNotation:", edit210.dotNotation);
if (edit210.durationInput === "3 hr 30 min" && edit210.totalMinutes === 210) {
  passed++;
  console.log("[PASS] parseExistingStudy(210, 3.5) works correctly.");
} else {
  failed++;
  console.error("[FAIL] parseExistingStudy(210, 3.5) output:", edit210);
}

// Test getActualStudyHours
console.log("\n=== TESTING getActualStudyHours ===");
const actual1_5 = getActualStudyHours({ studyMinutes: 90, studyHours: 1.5 });
if (actual1_5 === 1.5) {
  passed++;
  console.log("[PASS] getActualStudyHours({ studyMinutes: 90, studyHours: 1.5 }) = 1.5");
} else {
  failed++;
  console.error("[FAIL] getActualStudyHours returned", actual1_5);
}

console.log(`\nTEST SUMMARY: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
