import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";

function shift(day, days) {
  const date = new Date(day + "T12:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function runAcceptanceJourneys({ browser, base, client }) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const width of [320, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
      timezoneId: "Asia/Kolkata",
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      const email = "journey-" + width + "@example.invalid",
        password = randomBytes(24).toString("hex");
      const auth = await context.request.post(base + "/api/auth/register", {
        data: { email, password, name: "Avery" },
      });
      assert.equal(auth.status(), 200);
      const authenticated = async (path, data) => {
        const response =
          data === undefined
            ? await context.request.get(base + "/api/" + path)
            : await context.request.post(base + "/api/" + path, { data });
        assert.equal(
          response.status(),
          200,
          path + ": " + (response.ok() ? "" : await response.text()),
        );
        return response.json();
      };
      const me = await authenticated("auth/me");
      const account = me.user.id;
      await page.goto(base + "/login");
      const today = await page.evaluate(() => {
        const d = new Date();
        return (
          d.getFullYear() +
          "-" +
          String(d.getMonth() + 1).padStart(2, "0") +
          "-" +
          String(d.getDate()).padStart(2, "0")
        );
      });
      const monday = shift(
        today,
        -((new Date(today + "T12:00Z").getUTCDay() + 6) % 7),
      );
      const lastMonday = shift(monday, -7);
      const lastSunday = shift(monday, -1);
      const lastMonth = shift(today.slice(0, 7) + "-01", -1).slice(0, 7);
      const oldStart = lastMonth + "-01";
      for (let day = 14; day >= 1; day--) {
        const date = shift(monday, -day);
        await authenticated("routines", {
          date,
          studyMinutes: day > 7 ? 60 : 120,
          studySubject: day > 7 ? "Algorithms" : "Linear algebra",
          nightSleepHours: day === 1 ? 0 : day === 2 ? null : 8,
          runDistanceKm: day === 2 ? 0 : day % 3 === 0 ? 4 : null,
          workoutType: day === 1 ? "Leave" : null,
        });
      }
      const goal = (
        await authenticated("goals", {
          type: "STUDY_HOURS",
          period: "MONTHLY",
          targetValue: 50,
          today,
        })
      ).goal;
      await client.query(
        'INSERT INTO "GoalRevision" ("goalId","effectiveDate","targetValue") VALUES ($1,$2,$3)',
        [goal.id, oldStart, 30],
      );
      await authenticated("habits", {
        name: "Read a chapter",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        minutes: 20,
        startDate: shift(monday, -14),
      });
      const search = await context.request.post(base + "/api/auth/logout");
      assert.equal(search.status(), 200);
      await page.reload();
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign In", exact: true }).click();
      await page.getByRole("heading", { name: /Hello, Avery/ }).waitFor();
      await page.getByText("0 of 1 complete", { exact: true }).waitFor();
      for (const size of await page
        .locator(".bottomnav a")
        .evaluateAll((nodes) =>
          nodes.map((node) => [
            node.getBoundingClientRect().width,
            node.getBoundingClientRect().height,
          ]),
        )) {
        assert.ok(
          size[0] >= 44 && size[1] >= 44,
          "Bottom navigation hit target",
        );
      }
      await page.locator(".skip").focus();
      await page.keyboard.press("Enter");
      assert.equal(
        await page.evaluate(() => document.activeElement?.id),
        "content",
      );
      await page.getByRole("link", { name: "Plan today" }).click();
      await page.waitForFunction(
        (date) => document.querySelector('input[type="date"]')?.value === date,
        today,
      );
      await page.getByRole("button", { name: "Suggest a plan" }).click();
      await page.getByRole("button", { name: "Review and edit" }).click();
      await page.getByRole("button", { name: "Save Daily Plan" }).click();
      await page.getByText("Saved. Your calendar", { exact: false }).waitFor();

      await page
        .locator(".bottomnav")
        .getByRole("link", { name: "Focus timer" })
        .click();
      await page.getByLabel("Custom minutes").fill("1");
      await page.getByLabel("Subject").fill("Linear algebra");
      await page.getByRole("button", { name: "Start session" }).click();
      await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
      await page.reload();
      await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      await page.getByRole("button", { name: "Resume", exact: true }).waitFor();
      await page.getByRole("button", { name: "Resume", exact: true }).click();
      await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
      const focus = (await authenticated("focus")).find(
        (item) => item.state === "running",
      );
      assert.ok(focus);
      assert.equal(
        (
          await client.query(
            'UPDATE "FocusSession" SET "endsAt"=TIMESTAMP \'2000-01-01 00:00:00\' WHERE id=$1 AND "userId"=$2',
            [focus.id, account],
          )
        ).rowCount,
        1,
      );
      await page.reload();
      await page.getByRole("button", { name: "Review study entry" }).waitFor();
      assert.equal(
        (await authenticated("focus?today=" + today)).stats.todayMinutes,
        1,
      );

      await page
        .locator(".bottomnav")
        .getByRole("link", { name: "Today" })
        .click();
      await page.getByRole("link", { name: "Open habits" }).click();
      await page.getByLabel("Read a chapter completion").selectOption("done");
      await page
        .getByLabel("Read a chapter completion")
        .locator("option:checked")
        .filter({ hasText: "Completed" })
        .waitFor({ state: "attached" });
      await page
        .locator(".bottomnav")
        .getByRole("link", { name: "Today" })
        .click();
      await page.getByText("1 of 1 complete", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Log today's routine" }).click();
      const dialog = page.getByRole("dialog");
      await dialog
        .getByLabel("Study Duration", { exact: false })
        .fill("90 min");
      await dialog.getByRole("button", { name: "Save Routine" }).click();
      await page.getByRole("button", { name: "Edit today's entry" }).waitFor();
      const todaySummary = await authenticated("dashboard?today=" + today);
      assert.equal(todaySummary.todayRoutine.studyMinutes, 90);
      assert.ok(todaySummary.todayPlan);
      assert.equal(todaySummary.todayHabits.done, 1);
      console.log("PASS daily journey and timer reload at", width + "px");

      await page.goto(base + "/calendar?date=" + lastSunday);
      await page.getByRole("button", { name: "Edit Routine" }).click();
      await page
        .getByRole("dialog", { name: "Daily routine" })
        .getByLabel("Study Duration", { exact: false })
        .fill("90 min");
      await page.getByRole("button", { name: "Save Routine" }).click();
      // The edit trigger behind the dialog can be visible before the POST commits.
      await page
        .getByRole("dialog", { name: "Daily routine" })
        .waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Edit Routine" }).waitFor();
      const history = (
        await authenticated(
          "routines?startDate=" + lastSunday + "&endDate=" + lastSunday,
        )
      ).routines[0];
      assert.equal(history.studyMinutes, 90);
      assert.equal(history.workoutType, "Leave");
      assert.equal(history.runDistanceKm, null);
      await page.goto(base + "/weekly-analysis");
      await page.getByRole("heading", { name: "Weekly goals" }).waitFor();
      await page.goto(base + "/monthly-review");
      await page.getByLabel("Report month").fill(lastMonth);
      await page.getByText("Effective " + oldStart, { exact: true }).waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      console.log(
        "PASS historical date editing, Leave preservation, weekly and month-end goal review at",
        width + "px",
      );

      await page.goto(base + "/assistant");
      await page.getByText("Local coach", { exact: false }).waitFor();
      const question = page.getByLabel("Your question");
      const ask = async (text, matcher) => {
        await question.fill(text);
        await page
          .getByRole("button", { name: "Ask coach", exact: true })
          .click();
        await page
          .locator("article.chat-message:not(.chat-user)")
          .last()
          .getByText(matcher, { exact: false })
          .waitFor();
        await page
          .getByRole("button", { name: "Ask coach", exact: true })
          .waitFor();
      };
      await ask(
        "How many hours did I spend studying last week?",
        /13\.5 hours/,
      );
      await ask("Compare it with the previous week.", /7 hours/);
      await ask(
        "How about sleep and habits in that same period?",
        /days with sleep data/,
      );
      assert.match(
        await page
          .locator("article.chat-message:not(.chat-user)")
          .last()
          .textContent(),
        new RegExp(lastMonday + " through " + lastSunday),
      );
      await ask("What should I plan for tomorrow?", /study/);
      const id = await page.getByLabel("Conversation history").inputValue();
      await page.reload();
      await page.getByLabel("Conversation history").selectOption(id);
      await page.locator("article.chat-message").nth(7).waitFor();
      assert.equal(await page.locator("article.chat-message").count(), 8);

      await page.goto(base + "/planner");
      const earlier = shift(today, -120);
      await page
        .getByLabel("Describe your activity")
        .fill(
          "I studied Linear Algebra for one hour and 30 minutes on " + earlier,
        );
      await page.getByRole("button", { name: "Preview entry" }).click();
      await page.getByRole("heading", { name: new RegExp(earlier) }).waitFor();
      assert.equal(
        (
          await authenticated(
            "routines?startDate=" + earlier + "&endDate=" + earlier,
          )
        ).routines.length,
        0,
      );
      await page.getByRole("button", { name: "Review and edit" }).click();
      await page
        .getByRole("dialog")
        .getByLabel("Study Duration", { exact: false })
        .waitFor();
      await page.getByRole("button", { name: "Save Routine" }).click();
      await page.getByText("Saved. Your calendar", { exact: false }).waitFor();
      await page.goto(base + "/analytics");
      await page
        .getByRole("heading", { name: "Activity Time Series" })
        .waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      console.log(
        "PASS multi-turn keyless coach, persisted conversation, confirmed text logging and analytics at",
        width + "px",
      );
    } finally {
      await context.close();
    }
  }
}

export async function verifyProviderControls({
  fixtureKey,
  browser,
  base,
  cookie,
  abortFile,
}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 800 },
  });
  try {
    const [name, ...value] = cookie.split("=");
    await context.addCookies([{ name, value: value.join("="), url: base }]);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const getConversations = async () => {
      const r = await context.request.get(base + "/api/assistant", {
        headers: { cookie },
      });
      assert.equal(r.status(), 200);
      const payload = await r.json();
      assert.equal(payload.provider, "openai");
      assert.equal(
        JSON.stringify(payload).includes(fixtureKey),
        false,
      );
      return payload.conversations;
    };
    const baseline = (await getConversations()).length;
    await page.goto(base + "/assistant");
    await page.getByText("Language model · OpenAI", { exact: false }).waitFor();
    const input = page.getByLabel("Your question");
    await page.getByLabel("Allow external questions").check()
    await input.fill("Study cancellation fixture");
    const posted = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/assistant") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Ask coach" }).click();
    assert.match((await posted).headers()["cache-control"], /no-transform/);
    await page
      .getByRole("status")
      .getByText("Recorded study totaled", { exact: false })
      .waitFor();
    await page
      .getByRole("button", { name: "Stop", exact: true })
      .click();
    try {
      await page
        .getByText("Generation stopped.", { exact: false })
        .waitFor({ timeout: 7000 });
    } catch (error) {
      console.error(
        "Provider stop browser state:",
        await page.locator(".coach-page").innerText(),
      );
      throw error;
    }
    assert.equal(await input.inputValue(), "Study cancellation fixture");
    assert.equal((await getConversations()).length, baseline);

    await input.fill("Study retry fixture");
    await page
      .getByRole("button", { name: /Ask coach|Retry/ })
      .first()
      .click();
    await page.getByText("provider could not", { exact: false }).waitFor();
    assert.equal((await getConversations()).length, baseline);
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await page.locator("article.chat-message:not(.chat-user)").last().waitFor();
    assert.equal((await getConversations()).length, baseline + 1);

    await input.fill("Study fallback fixture");
    await page.getByRole("button", { name: "Ask coach" }).click();
    await page.getByText("provider could not", { exact: false }).waitFor();
    await page.getByRole("button", { name: "Ask local coach instead" }).click();
    await page
      .getByText("This reply used the local coach", { exact: false })
      .waitFor();
    await page.getByRole("button", { name: "Ask coach" }).waitFor();
    assert.equal(await page.locator("article.chat-message").count(), 4);
    assert.ok(
      existsSync(abortFile),
      "Browser cancellation must reach the provider stream",
    );
    assert.equal((await getConversations()).length, baseline + 1);
    console.log(
      "PASS browser streamed provider cancellation, same-question retry and local fallback in one saved conversation.",
    );
  } finally {
    await context.close();
  }
}
