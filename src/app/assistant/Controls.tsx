"use client";
import { useState, useRef, useEffect } from "react";
import {
  Mic,
  Volume2,
  SlidersHorizontal,
  Activity,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import type { Envelope, Preview, Card } from "@/lib/coach/contract";
import {
  categories,
  type Preferences,
  type Prompt,
} from "@/lib/coach/preferences";

async function control(body: object) {
  const r = await fetch("/api/copilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      "This request expired or changed. Refresh and check the source.",
    );
  return r.json();
}
export function PreferencesPanel({
  suggest,
}: {
  suggest: (q: string) => void;
}) {
  const [prefs, set] = useState<Preferences>(),
    [item, show] = useState<Prompt | null>(null),
    [status, msg] = useState(""),
    [busy, wait] = useState(false),
    [dirty, edit] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/copilot", { signal: abort.signal })
      .then((r) => r.json())
      .then((x) => set(x.prefs))
      .catch(() => {});
    return () => abort.abort();
  }, []);
  async function run(body: object) {
    wait(true);
    try {
      const x = await control(body);
      set(x.prefs);
      show(x.item);
      edit(false);
      msg(
        "action" in body && body.action === "check"
          ? x.item
            ? ""
            : x.unavailable
              ? "Some evidence is unavailable."
              : "Nothing to show right now. Quiet hours and limits apply."
          : "Saved.",
      );
    } catch {
      msg("Could not update. Refresh and try again.");
    } finally {
      wait(false);
    }
  }
  function patch(p: Partial<Preferences>) {
    if (prefs) {
      set({ ...prefs, ...p });
      edit(true);
      msg("");
      show(null);
    }
  }
  return (
    <details className="cp-settings">
      <summary>
        <SlidersHorizontal size={16} /> Privacy & reminders ·{" "}
        {prefs?.enabled ? "on" : "off"}
      </summary>
      <p>
        Checks run here only when you ask. Up to three per UTC day, with a day
        between reminders in each category. No push notifications.{" "}
        <Link href="/memory">Memory permissions</Link>
      </p>
      {prefs ? (
        <fieldset disabled={busy}>
          <label>
            <input
              type="checkbox"
              checked={prefs.enabled}
              onChange={(e) => patch({ enabled: e.target.checked })}
            />{" "}
            Enable in-app reminders
          </label>
          {prefs.enabled && (
            <>
              <div className="actions">
                {categories.map((c) => (
                  <label key={c}>
                    <input
                      type="checkbox"
                      checked={prefs.categories.includes(c)}
                      onChange={(e) =>
                        patch({
                          categories: e.target.checked
                            ? [...prefs.categories, c]
                            : prefs.categories.filter((v) => v !== c),
                        })
                      }
                    />
                    {c}
                  </label>
                ))}
              </div>
              <div className="actions">
                {(["start", "end"] as const).map((k) => (
                  <label key={k}>
                    Quiet {k} UTC
                    <select
                      value={prefs[k]}
                      onChange={(e) => patch({ [k]: Number(e.target.value) })}
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>
                          {String(i).padStart(2, "0")}:00
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <small>Matching hours turn quiet time off.</small>
              </div>
            </>
          )}
          <div className="actions">
            <button
              className="button"
              disabled={!dirty}
              onClick={() => run({ action: "settings", prefs })}
            >
              Save preferences
            </button>
            {prefs.enabled && (
              <button
                className="button"
                disabled={dirty}
                onClick={() => run({ action: "check" })}
              >
                Check now
              </button>
            )}
          </div>
          {item && (
            <div className="cp-result">
              <strong>
                {item.category} · {item.evidence}
              </strong>
              <p>
                {item.reason} {item.limit}
              </p>
              <small>{item.at}</small>
              <div className="actions">
                <Link href={item.href}>{item.action}</Link>
                <button
                  className="button"
                  onClick={() =>
                    suggest(
                      {
                        Learning: "Show my learning progress",
                        Experiments: "Review my experiments",
                        Recovery: "Help me recover",
                        Decisions: "Review my decisions",
                        Memory: "Show approved memories",
                        Capacity: "Check time budget",
                        Goals: "Weekly goal progress",
                        Proposals:"Review my plan", Routine:"Show today’s routine",
                      }[item.category],
                    )
                  }
                >
                  Ask about this
                </button>
                {Object.entries({
                  dismiss: "Dismiss",
                  later: "Snooze 1h",
                  useful: "Helpful",
                  irrelevant: "Mute for a week",
                }).map(([key, label]) => (
                  <button
                    className="button"
                    key={key}
                    onClick={() =>
                      run({
                        action: "feedback",
                        category: item.category,
                        feedback: key,
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </fieldset>
      ) : (
        <p>Checking availability…</p>
      )}
      <small aria-live="polite">{busy ? "Checking…" : status}</small>
    </details>
  );
}
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  abort: () => void;
  stop: () => void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: () => void;
  onend: () => void;
};
type SpeechConstructor = new () => Recognition;
function engine() {
  const w = window as Window & {
    SpeechRecognition?: SpeechConstructor;
    webkitSpeechRecognition?: SpeechConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
export function Voice({
  insert,
  lock,
}: {
  insert: (text: string) => void;
  lock: (x: boolean) => void;
}) {
  const [ok, set] = useState(false),
    [consent, allow] = useState(false),
    [live, start] = useState(false),
    [text, edit] = useState<string | null>(null),
    [status, msg] = useState("");
  const current = useRef<Recognition | null>(null);
  useEffect(() => {
    const t = setTimeout(() => set(!!engine() && window.isSecureContext), 0);
    return () => {
      clearTimeout(t);
      const rec = current.current;
      current.current = null;
      rec?.abort();
    };
  }, []);
  function listen() {
    const C = engine();
    if (!C || !consent || current.current) return;
    try {
      const r = new C();
      current.current = r;
      r.continuous = false;
      r.interimResults = false;
      r.lang = "en-US";
      const finish = () => {
        if (current.current !== r) return;
        current.current = null;
        start(false);
        lock(false);
        allow(false);
      };
      r.onresult = (e) => {
        if (current.current === r)
          edit(
            Array.from(e.results, (x) => x[0].transcript)
              .join(" ")
              .slice(0, 2000),
          );
      };
      r.onend = finish;
      r.onerror = () => {
        if (current.current === r) {
          msg(
            "Recognition unavailable or permission denied. Type your question instead.",
          );
          finish();
        }
      };
      msg("");
      edit(null);
      start(true);
      lock(true);
      r.start();
      setTimeout(() => {
        if (current.current === r) {
          finish();
          r.abort();
        }
      }, 20000);
    } catch {
      current.current = null;
      start(false);
      lock(false);
      allow(false);
      msg("Could not start. Type instead.");
    }
  }
  return (
    <details
      className="cp-voice"
      onToggle={(e) => {
        if (!e.currentTarget.open && current.current) current.current.abort();
      }}
    >
      <summary>
        <Mic size={16} /> Voice input
      </summary>
      {ok ? (
        <>
          <p>
            Your browser may send audio to its speech service. RoutineOS stores
            no audio. Review the transcript, then submit the question yourself.
            Submitted text enters conversation history.
          </p>
          <label>
            <input
              type="checkbox"
              disabled={live}
              checked={consent}
              onChange={(e) => allow(e.target.checked)}
            />{" "}
            Allow browser speech processing for this recording
          </label>
          <button
            type="button"
            className="button"
            disabled={!consent}
            onClick={() => (live ? current.current?.stop() : listen())}
          >
            {live ? "Stop listening" : "Start microphone"}
          </button>
          {text !== null && (
            <>
              <label>
                Transcript
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={text}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="button"
                disabled={live || !text.trim()}
                onClick={() => {
                  insert(text);
                  edit(null);
                }}
              >
                Use edited transcript
              </button>
            </>
          )}
          <span role="status">{live ? "Listening…" : status}</span>
        </>
      ) : (
        <p>Speech recognition unavailable. Type your request below.</p>
      )}
    </details>
  );
}
export function Playback({ text }: { text: string }) {
  const [voices, set] = useState<SpeechSynthesisVoice[]>([]),
    [voice, pick] = useState(0),
    [playing, play] = useState(false),
    [paused, pause] = useState(false);
  useEffect(() => {
    const s = window.speechSynthesis;
    if (!s) return;
    function update() {
      set(s.getVoices().filter((v) => v.localService));
    }
    const id = setTimeout(update, 0);
    s.addEventListener("voiceschanged", update);
    return () => {
      clearTimeout(id);
      s.removeEventListener("voiceschanged", update);
      s.cancel();
    };
  }, []);
  if (!voices.length) return null;
  function stop() {
    speechSynthesis.cancel();
    play(false);
    pause(false);
  }
  return (
    <details className="cp-voice">
      <summary>
        <Volume2 size={16} /> Read aloud
      </summary>
      <p>
        Only browser voices marked as local appear here. Anyone nearby may hear
        the answer.
      </p>
      <div className="actions">
        <select
          aria-label="Reading voice"
          disabled={playing}
          value={voice}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {voices.map((v, i) => (
            <option key={i} value={i}>
              {v.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="button"
          disabled={playing || !voices[voice]}
          onClick={() => {
            stop();
            const u = new SpeechSynthesisUtterance(text);
            u.voice = voices[voice];
            u.onend = u.onerror = () => play(false);
            speechSynthesis.speak(u);
            play(true);
          }}
        >
          Play
        </button>
        <button
          type="button"
          className="button"
          disabled={!playing}
          onClick={() => {
            if (paused) speechSynthesis.resume();
            else speechSynthesis.pause();
            pause(!paused);
          }}
        >
          {paused ? "Resume" : "Pause"}
        </button>
        <button
          type="button"
          className="button"
          disabled={!playing}
          onClick={stop}
        >
          Stop reading
        </button>
      </div>
    </details>
  );
}
function Approval({
  p,
  id,
  request,
}: {
  p: Preview;
  id: string;
  request: string;
}) {
  const [state, set] = useState(p.state),
    [error, msg] = useState(""),
    [busy, wait] = useState(false);
  async function submit(action: string) {
    wait(true);
    try {
      const x = await control({ action, id, request, confirm: true });
      set(x.state);
    } catch {
      msg(
        "Unavailable or stale. Check the record and request a fresh preview.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="cp-approve">
      <strong>
        {p.permission} · {p.operation.date}
      </strong>
      <p>Before · {p.before}</p>
      <p>After · {p.after}</p>
      <small>
        Expires {new Date(p.expires).toLocaleString()} · Record version{" "}
        {p.version}
      </small>
      {error ? (
        <p role="alert">{error}</p>
      ) : state === "pending" ? (
        <div className="actions">
          <button
            className="cta"
            disabled={busy}
            onClick={() => submit("approve")}
          >
            Approve change
          </button>
          <button
            className="button"
            disabled={busy}
            onClick={() => submit("reject")}
          >
            Reject
          </button>
        </div>
      ) : (
        <p role="status">Change {state}</p>
      )}
    </section>
  );
}
function Metrics({ card }: { card: Card }) {
  const bars = [
    "forecast",
    "simulation",
    "budget",
    "learning",
    "goal",
  ].includes(card.tool);
  return (
    <div className="cp-grid">
      {card.metrics.map((v, i) => (
        <div key={i}>
          <span>{v.label}</span>
          <strong>
            {v.value}{" "}
            <small>{v.value === 1 ? v.unit.replace(/s$/, "") : v.unit}</small>
          </strong>
          {bars && v.label !== "Week projection" && v.value >= 0 && (
            <i aria-hidden>
              <b
                style={{
                  width:
                    (100 * v.value) /
                      Math.max(
                        1,
                        ...card.metrics
                          .filter(
                            (k) =>
                              k.unit === v.unit &&
                              k.label !== "Week projection",
                          )
                          .map((k) => k.value),
                      ) +
                    "%",
                }}
              />
            </i>
          )}
        </div>
      ))}
    </div>
  );
}
export function Result({ data, id }: { data: Envelope; id: string }) {
  return (
    <div className="cp-answer">
      <details>
        <summary>
          <Activity size={15} />
          {data.workflow} · {data.source}
        </summary>
        <small>
          {data.at} · {data.request}
        </small>
        {data.trace.map((x) => (
          <p key={x.tool}>
            {x.tool} · {x.status} · {x.ms} ms
          </p>
        ))}
      </details>
      {data.cards.map((c) => (
        <section className="cp-result" key={c.tool}>
          <div className="cp-head">
            <strong>{c.title}</strong>
            <small>
              {c.kind} · {c.period}
            </small>
          </div>
          <Metrics card={c} />
          <p>{c.note}</p>
          {c.preview && (
            <Approval p={c.preview} id={id} request={data.request} />
          )}
          <div className="cp-head">
            <details>
              <summary>Evidence</summary>
              {c.evidence.map((r, i) => (
                <small key={i}>{r}</small>
              ))}
            </details>
            <Link href={c.href}>
              {c.action} <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
      ))}
    </div>
  );
}
