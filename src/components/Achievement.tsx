"use client";
import { useState } from "react";
import Image from "next/image";
export function CelebrationSetting({ userId }: { userId: string }) {
  const key = "achievements:" + userId;
  const [on, setOn] = useState(() => localStorage.getItem(key) === "on");
  return (
    <label className="actions">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          localStorage.setItem(key, e.target.checked ? "on" : "off");
        }}
      />
      Show milestone celebrations on this device
    </label>
  );
}
export default function Achievement({
  userId,
  week,
  goal,
}: {
  userId: string;
  week: boolean;
  goal: boolean;
}) {
  const [show, setShow] = useState(
    () => localStorage.getItem("achievements:" + userId) === "on",
  );
  if (!show || (!week && !goal)) return null;
  return (
    <aside className="panel dashhead" role="status">
      <span className="actions">
        <Image
          className="au-award"
          alt=""
          unoptimized
          src="/aurora/achievement.webp"
          width={64}
          height={64}
        />
        {week
          ? "You logged a full week of routines."
          : "You reached a current goal."}
      </span>
      <button onClick={() => setShow(false)}>Dismiss</button>
    </aside>
  );
}
