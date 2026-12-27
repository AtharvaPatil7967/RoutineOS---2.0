import { dateKey, preceding, shift, type Period } from "../behavior";

function monthStart(day: string, offset: number) {
  const date = new Date(day.slice(0, 7) + "-01T12:00Z");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}

export function chooseLocalAnswer(
  question: string,
  today: string,
  previous?: Period,
) {
  const text = question.toLowerCase();
  const explicit = [...new Set(text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [])];
  const monday = shift(
    today,
    -((new Date(today + "T12:00Z").getUTCDay() + 6) % 7),
  );
  const month = monthStart(today, 0);
  const weeks = /\b(last|past)\s+(\d{1,2})\s+weeks?\b/.exec(text);
  const days = /\b(last|past)\s+(\d{1,3})\s+days?\b/.exec(text);
  const monthly =
    /\b(?:(?:last|past)\s+)?([1-9]|one|two|three|four|six|twelve)\s+months?\b/.exec(
      text,
    );
  const words: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    six: 6,
    twelve: 12,
  };
  const plan =
    /\btomorrow\b.*\b(plan|priorit\w*)\b|\b(plan|priorit\w*)\b.*\btomorrow\b/.test(
      text,
    );
  const averageWeek = /\baverage week\b/.test(text);
  const compare = /\b(compare|comparison|difference|versus|vs)\b/.test(text);
  let period: Period = { start: shift(today, -27), end: today };
  if (
    explicit.length > 2 ||
    explicit.some((date) => !dateKey.safeParse(date).success)
  ) {
    throw new Error("Use one date or a single valid date range.");
  }
  if (explicit.length) period = { start: explicit[0], end: explicit.at(-1)! };
  else if (averageWeek) period = { start: shift(monday, -28), end: today };
  else if (plan) period = { start: shift(today, -27), end: today };
  else if (monthly)
    period = {
      start: monthStart(today, -(words[monthly[1]] ?? Number(monthly[1]))),
      end: shift(month, -1),
    };
  else if (/\blast month\b/.test(text))
    period = { start: monthStart(today, -1), end: shift(month, -1) };
  else if (/\bthis month\b/.test(text)) period = { start: month, end: today };
  else if (weeks)
    period = {
      start: shift(monday, -7 * Math.min(52, Math.max(1, Number(weeks[2])))),
      end: shift(monday, -1),
    };
  else if (days)
    period = {
      start: shift(today, 1 - Math.min(366, Math.max(1, Number(days[2])))),
      end: today,
    };
  else if (/\blast week\b/.test(text))
    period = { start: shift(monday, -7), end: shift(monday, -1) };
  else if (/\bthis week\b/.test(text)) period = { start: monday, end: today };
  else if (/\byesterday\b/.test(text))
    period = { start: shift(today, -1), end: shift(today, -1) };
  else if (/\btoday\b/.test(text)) period = { start: today, end: today };
  else if (previous && /\b(week before that|period before that)\b/.test(text))
    period = preceding(previous);
  else if (
    previous &&
    (/^(and\b|what about\b|how about\b|compare\b)/.test(text) ||
      /\b(same period|same week|that week|those days|that period)\b/.test(text))
  )
    period = previous;

  const facts = new Set<string>();
  if (averageWeek) facts.add("averageWeek");
  if (/\bscore\b/.test(text)) {
    facts.add("scoreChange");
    facts.add("study");
    facts.add("sleep");
    facts.add("movement");
  }
  if (plan) facts.add("suggestion");
  if (/\bgoals?\b|\btarget\b/.test(text)) facts.add("goalPace");
  if (/\bhabits?\b/.test(text))
    facts.add(
      /\b(incomplete|missed|struggl\w*)\b/.test(text)
        ? "habitMisses"
        : "habits",
    );
  if (/\bsleep\b/.test(text)) facts.add("sleep");
  if (/\b(exercise|workouts?|running)\b/.test(text)) facts.add("movement");
  if (/\b(study|studied|studying|revision)\b/.test(text) && !averageWeek)
    facts.add(compare ? "compare" : "study");
  if (
    /\b(weekday|weekdays|consistent|consistency)\b/.test(text) &&
    !/\bhabits?\b/.test(text)
  )
    facts.add("consistency");
  if (monthly) facts.add("monthlyStudy");
  if (/\b(planning accuracy|planned vs actual|planning gap)\b/.test(text))
    facts.add("plan");
  if (
    /\b(sleep and study|sleep versus study|sleep vs study|correlation)\b/.test(
      text,
    )
  )
    facts.add("relationship");
  if (
    /\b(trends?|review|patterns?|improve|productive|productivity|recap)\b/.test(
      text,
    )
  ) {
    facts.add("coverage");
    facts.add("compare");
    facts.add("next");
  }
  if (!facts.size && compare) facts.add("compare");
  return {
    period,
    facts: facts.size ? [...facts].slice(0, 6) : ["unavailable"],
  };
}
