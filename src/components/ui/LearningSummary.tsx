"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
export function LearningSummary() {
  const [item, set] = useState<{
    due: number;
    next: { date: string; objective: { label: string } };
  }>();
  useEffect(() => {
    let live = true;
    fetch("/api/intelligence/learning?view=summary", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (live && d.next) set(d);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return item ? (
    <Link className="os-kicker" href="/goals?learning=reviews">
      Learning ·{" "}
      {item.due ? item.due + " reviews due" : "Next review " + item.next.date} ·{" "}
      {item.next.objective.label}
    </Link>
  ) : null;
}
