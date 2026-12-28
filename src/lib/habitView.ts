type Check = { habitId: string; date: string; state: string };
type Row = { id: string; checks: Check[] };

// Apply a single acknowledged mutation without replacing unrelated days.
export function applyCheck<T extends Row>(rows: T[], check: Check): T[] {
  return rows.map((row) => {
    if (row.id !== check.habitId) return row;
    const checks = row.checks.filter((item) => item.date !== check.date);
    if (check.state !== "unlogged") checks.push(check);
    return { ...row, checks };
  });
}

export function dashboardHabits(
  rows: (Row & {
    name: string;
    paused: boolean;
    startDate: string;
    weekdays: number[];
  })[],
  today: string,
  weekday: number,
) {
  const due = rows.filter(
    (row) =>
      !row.paused && row.startDate <= today && row.weekdays.includes(weekday),
  );
  const state = (row: Row) =>
    row.checks.find((item) => item.date === today)?.state;
  return {
    todayHabits: {
      scheduled: due.length,
      done: due.filter((row) => state(row) === "done").length,
      next: due.find((row) => !state(row))?.name ?? null,
    },
    habitWeek: rows
      .slice(0, 5)
      .map(({ id, name, paused, checks }) => ({ id, name, paused, checks })),
  };
}
