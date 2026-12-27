"use client";
import { useEffect, useState } from "react";
import type { Habit, HabitCheck } from "@prisma/client";
import { getLocalDateString } from "@/lib/dateUtils";

export function ReminderSettings({ userId }: { userId: string }) {
  const key = "reminder:" + userId;
  const [time, setTime] = useState(() => localStorage.getItem(key) || "20:00");
  const [routine, setRoutine] = useState(
    () => localStorage.getItem(key + ":routine") !== "off",
  );
  const [habits, setHabits] = useState(
    () => localStorage.getItem(key + ":habits") === "on",
  );
  const [status, setStatus] = useState(() =>
    localStorage.getItem(key) ? "Enabled" : "Off",
  );
  async function enable() {
    if (!("Notification" in window))
      return setStatus("Unsupported in this browser");
    try {
      if ((await Notification.requestPermission()) !== "granted")
        return setStatus("Permission was declined");
      localStorage.setItem(key + ":routine", routine ? "on" : "off");
      localStorage.setItem(key + ":habits", habits ? "on" : "off");
      localStorage.setItem(key, time);
      setStatus("Enabled");
    } catch {
      setStatus("This browser could not enable notifications.");
    }
  }
  return (
    <section className="panel stack">
      <h2>Daily reminder</h2>
      <p>
        Choose what to check at your reminder time while the workspace is open.
      </p>
      <label>
        <input
          type="checkbox"
          checked={routine}
          onChange={(e) => setRoutine(e.target.checked)}
        />{" "}
        Daily routine still to log
      </label>
      <label>
        <input
          type="checkbox"
          checked={habits}
          onChange={(e) => setHabits(e.target.checked)}
        />{" "}
        Scheduled habits still to check
      </label>
      <div className="actions">
        <input
          type="time"
          aria-label="Reminder time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <button
          className="button"
          type="button"
          disabled={!time || (!routine && !habits)}
          onClick={enable}
        >
          Enable reminder
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem(key);
            setStatus("Off");
          }}
        >
          Turn off
        </button>
      </div>
      <small role="status">{status}</small>
    </section>
  );
}

async function pendingReminder(userId: string, now: Date, signal: AbortSignal) {
  const day = getLocalDateString(now),
    key = "reminder:" + userId;
  const time = localStorage.getItem(key);
  if (
    !time ||
    time > now.toTimeString().slice(0, 5) ||
    localStorage.getItem(key + ":sent") === day ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  )
    return;
  const routine = localStorage.getItem(key + ":routine") !== "off";
  const habits = localStorage.getItem(key + ":habits") === "on";
  const get = async (path: string) => {
    const response = await fetch(path, { signal, cache: "no-store" });
    if (!response.ok) throw Error("Could not check reminder");
    return response.json();
  };
  const [log, scheduled] = await Promise.all([
    routine ? get("/api/routines?startDate=" + day + "&endDate=" + day) : null,
    habits ? get("/api/habits?start=" + day + "&end=" + day) : [],
  ]);
  const routineDue = routine && log.routines.length === 0;
  const habitDue = scheduled.some(
    (h: Habit & { checks: HabitCheck[] }) =>
      !h.paused &&
      h.startDate <= day &&
      h.weekdays.includes(now.getDay()) &&
      !h.checks.length,
  );
  if (signal.aborted || localStorage.getItem(key) !== time) return;
  if (routineDue || habitDue) {
    const title =
      routineDue && habitDue
        ? "Your routine and scheduled habits are ready to log"
        : habitDue
          ? "You have scheduled habits to check"
          : "Time to log your routine";
    const tag = "routineos-reminder-" + userId;
    const registration =
      "serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistration()
        : undefined;
    if (signal.aborted) return;
    if (registration?.active)
      await registration.showNotification(title, { tag });
    else new Notification(title, { tag });
  }
  localStorage.setItem(key + ":sent", day);
}
export default function Reminders({ userId }: { userId: string }) {
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function check() {
      if (busy) return;
      busy = true;
      try {
        await pendingReminder(userId, new Date(), controller.signal);
      } catch {
        /* Retry transient browser or network failures on the next interval. */
      } finally {
        busy = false;
      }
    }
    void check();
    const timer = setInterval(check, 20000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [userId]);
  return null;
}
