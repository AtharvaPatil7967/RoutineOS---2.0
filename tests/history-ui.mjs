import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import * as x from "xlsx";
export async function verifyHistory({ call, browser, base, cookie, other }) {
  const uid = (await (await call("auth/me", { cookie })).json()).user.id;
  const post = async (body, expected = 200, c = cookie) =>
    (
      await call("history", {
        cookie: c,
        method: "POST",
        body: { owner: uid, ...body },
        expected,
      })
    ).json();
  await call("history", { expected: 401 });
  await post({ action: "preview", dates: [] }, 403, other);
  const date = "2024-05-18",
    second = "2024-05-19";
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await ctx.addCookies([
    { name: cookie.split("=")[0], value: cookie.split("=")[1], url: base },
  ]);
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on("dialog", (d) => d.accept());
    await p.goto(base + "/settings");
    const root = p.locator("#history-center");
    await root.locator("summary").click();
    const upload = root.locator("input[type=file]");
    await upload.setInputFiles({
      name: "demo.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Date,StudyMinutes\n2024-05-18,60\n"),
    });
    await root.getByText(/1 new dates/).waitFor();
    const b = x.utils.book_new();
    for (const [name, rows] of [
      [
        "First",
        [
          [date, "45 min"],
          ["bad", "1 hr"],
        ],
      ],
      [
        "Second",
        [
          [date, "2 hr"],
          [second, "30 min"],
        ],
      ],
    ])
      x.utils.book_append_sheet(
        b,
        x.utils.aoa_to_sheet([["Dates", "Study"], ...rows]),
        name,
      );
    await upload.setInputFiles({
      name: "multi.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: x.write(b, { type: "buffer", bookType: "xlsx" }),
    });
    await root.getByText(/2 new dates.*1 repeated.*1 need review/).waitFor();
    await root
      .getByText(/Second · row 2/)
      .locator("input")
      .check();
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await root.getByRole("button", { name: /Import selected/ }).click();
    await root.getByText("Imported 2 days.", { exact: false }).waitFor();
  } finally {
    await ctx.close();
  }
  const batch = (await (await call("history", { cookie })).json())[0];
  assert.equal(batch.count, 2);
  assert.deepEqual(await (await call("history", { cookie: other })).json(), []);
  const rollback = { action: "rollback", id: batch.id, confirm: true };
  const otherId = (await (await call("auth/me", { cookie: other })).json()).user
    .id;
  await post({ ...rollback, owner: otherId }, 404, other);
  const get = async (path) => (await call(path, { cookie })).json();
  const saved = async () =>
    (await get("routines?startDate=" + date + "&endDate=" + second)).routines;
  const list = await saved();
  assert.equal(list.find((r) => r.date === date).studyMinutes, 120);
  assert.equal(
    (await get("intelligence/life?view=replay&date=" + date)).row.study,
    120,
  );
  assert.ok(
    (
      await get(
        "intelligence/life?view=timeline&start=" + date + "&end=" + second,
      )
    ).total >= 2,
  );
  await get(
    "analytics/longterm?range=custom&startDate=" + date + "&endDate=" + second,
  );
  await get("intelligence/twin");
  const row = {
    date,
    status: "COMPLETED",
    studyMinutes: 5,
    nightSleepHours: null,
    totalSleepHours: null,
    afternoonSleepHours: null,
    workoutDurationMinutes: null,
    steps: null,
    runDistanceKm: null,
    runDurationMinutes: null,
    hobbyCompleted: null,
  };
  await post(
    {
      action: "import",
      id: randomUUID(),
      confirm: true,
      rows: [row, { ...row, date: "2024-05-20" }],
    },
    409,
  );
  assert.deepEqual(
    (await post({ action: "preview", dates: [date, "2024-05-20"] })).existing,
    [date],
  );
  await post(rollback);
  assert.equal((await saved()).length, 0);
  await post(rollback, 409);
  const id = randomUUID(),
    request = { action: "import", id, confirm: true, rows: [row] };
  await post(request);
  await post(request, 409);
  const [created] = await saved();
  await call("routines", {
    cookie,
    method: "POST",
    body: {
      ...created,
      notes: "Synthetic correction",
      expectedUpdatedAt: created.updatedAt,
    },
  });
  await post({ ...rollback, id }, 409);
  assert.equal((await saved())[0].notes, "Synthetic correction");
  await call("routines/" + created.id, { method: "DELETE", cookie });
  console.log(
    "PASS history CSV, two sheets, conflict choice, timeline, replay, analytics, owner isolation, duplicate transaction and rollback",
  );
}
