"use client";
import { Result, Voice, PreferencesPanel, Playback } from "./Controls";
import type { Envelope } from "@/lib/coach/contract";
import "./copilot.css";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import Dialog from "@/components/Dialog";
import Link from "next/link";
import { Sparkles, Send, Plus, Copy, Square, ArrowUpRight } from "lucide-react";
import { getLocalDateString } from "@/lib/dateUtils";
type Message = {
  id?: string;
  copilot?: Envelope;
  role: string;
  content: string;
  source?: string;
};
export default function Assistant() {
  const [list, setList] = useState<{ id: string; title: string }[]>([]),
    [id, setId] = useState<string | null>(null),
    [messages, setMessages] = useState<Message[]>([]),
    [input, setInput] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [configured, configure] = useState<boolean | null>(null),
    [provider, setProvider] = useState<string | null>(null),
    [replyMode, setReplyMode] = useState<"local" | "provider" | null>(null),
    [action, setAction] = useState<"rename" | "delete" | null>(null),
    [title, setTitle] = useState(""),
    [updating, setUpdating] = useState(false),
    [draft, setDraft] = useState("");
  const [external, permit] = useState(false),
    [listening, lock] = useState(false),
    [workflow, status] = useState("");
  const abort = useRef<AbortController | null>(null);
  async function refresh() {
    const r = await fetch("/api/assistant");
    if (!r.ok) throw Error("Conversation storage is unavailable.");
    const d = await r.json();
    setList(d.conversations);
    configure(d.configured);
    setProvider(d.provider);
  }
  useEffect(() => {
    const initial = setTimeout(() => {
      refresh().catch((e) => setError(e.message));
      setInput(
        new URLSearchParams(location.search).get("q")?.slice(0, 2000) || "",
      );
    }, 0);
    return () => {
      clearTimeout(initial);
      abort.current?.abort();
    };
  }, []);
  async function choose(next: string) {
    setError("");
    permit(false);
    setInput("");
    setDraft("");
    setReplyMode(null);
    if (!next) {
      setId(null);
      setMessages([]);
      return;
    }
    setUpdating(true);
    try {
      const r = await fetch("/api/assistant?id=" + next);
      if (!r.ok) throw Error();
      setId(next);
      setMessages(
        (await r.json()).messages.map(
          (m: Message & { copilot?: { mode?: string } }) => ({
            ...m,
            source:
              m.copilot?.mode === "provider"
                ? "Provider response"
                : m.copilot
                  ? "Local coach"
                  : undefined,
          }),
        ),
      );
    } catch {
      setError("Could not open this conversation.");
    } finally {
      setUpdating(false);
    }
  }
  async function send(local = false) {
    const question = input.trim();
    if (!question || abort.current || listening || updating) return;
    status("");
    setBusy(true);
    setReplyMode(null);
    setDraft("");
    setError("");
    const ac = new AbortController();
    abort.current = ac;
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          question,
          external,
          request: crypto.randomUUID(),
          today: getLocalDateString(),
          ...(local ? { local: true } : {}),
        }),
        signal: ac.signal,
      });
      if (!r.ok) throw Error((await r.json()).error);
      if (ac.signal.aborted) return;
      const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
      let meta: Partial<Message> = {};
      let buffer = "",
        answer = "",
        source = "",
        saved = false;
      while (true) {
        const { value, done } = await reader.read();
        if (ac.signal.aborted) return;
        if (done) break;
        buffer += value;
        let index;
        while ((index = buffer.indexOf("\n")) >= 0) {
          const event = JSON.parse(buffer.slice(0, index));
          buffer = buffer.slice(index + 1);
          if (event.workflow) status(event.workflow);
          if (event.copilot)
            meta = { id: event.messageId, copilot: event.copilot };
          if (event.error) throw Error(event.error);
          if (event.mode === "local" || event.mode === "provider") {
            setReplyMode(event.mode);
            source =
              event.mode === "local" ? "Local coach" : "Provider response";
          }
          if (event.text) {
            answer += event.text;
            setDraft(answer);
          }
          if (event.id) {
            saved = true;
            setId(event.id);
          }
        }
      }
      if (!saved) throw Error("The response ended before it was saved.");
      setMessages((previous) => [
        ...previous,
        { role: "user", content: question },
        { role: "assistant", content: answer, source, ...meta },
      ]);
      setInput("");
      await refresh().catch(() =>
        setError(
          "The response was saved. Could not refresh the conversation list.",
        ),
      );
    } catch (e) {
      if (!ac.signal.aborted) {
        setError(e instanceof Error ? e.message : "Unable to reach the coach.");
      }
    } finally {
      if (abort.current === ac) {
        abort.current = null;
        setDraft("");
        setBusy(false);
      }
    }
  }
  function stopReply() {
    const current = abort.current;
    if (!current) return;
    abort.current = null;
    current.abort();
    setDraft("");
    setBusy(false);
    setError("Generation stopped. Your question is ready to edit.");
  }
  async function manage() {
    if (!id || !action) return;
    setUpdating(true);
    setError("");
    const remove = action === "delete";
    try {
      const r = await fetch("/api/assistant?id=" + id, {
        method: remove ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: remove ? undefined : JSON.stringify({ id, title }),
      });
      if (!r.ok) throw Error("Could not update this conversation.");
      setAction(null);
      if (remove) await choose("");
      await refresh();
    } catch (error) {
      setAction(null);
      setError(
        error instanceof Error
          ? error.message
          : "Could not update this conversation.",
      );
    } finally {
      setUpdating(false);
    }
  }
  return (
    <div className="page coach-page os-coach">
      <header>
        <span className="eyebrow">
          <Sparkles size={14} /> Personal intelligence
        </span>
        <h1>AI Copilot</h1>
      </header>
      <section className="panel stack os-conversation">
        <div className="actions">
          <select
            aria-label="Conversation history"
            disabled={busy || updating || listening}
            value={id || ""}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">New conversation</option>
            {list.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <button
            className="button"
            disabled={busy || updating || listening}
            onClick={() => choose("")}
          >
            <Plus size={16} /> New
          </button>
          {id && (
            <>
              <button
                disabled={busy || updating || listening}
                onClick={() => {
                  setTitle(list.find((item) => item.id === id)?.title ?? "");
                  setAction("rename");
                }}
              >
                Rename
              </button>
              <button
                disabled={busy || updating || listening}
                onClick={() => setAction("delete")}
              >
                Delete
              </button>
            </>
          )}
        </div>
        <PreferencesPanel suggest={setInput} />
        {!messages.length && !busy && (
          <div className="os-prompts">
            <Image
              unoptimized
              className="au-helper"
              src="/aurora/copilot.webp"
              width={96}
              height={96}
              alt=""
            />
            <h2>What would you like to understand?</h2>
            <div className="actions">
              {[
                "Compare my study time with last week.",
                "Show my study forecast",
                "Review my learning progress",
                "Help me recover my weekly target",
                "Simulate 60 minutes of study tomorrow",
                "Replay yesterday",
              ].map((q) => (
                <button className="button" key={q} onClick={() => setInput(q)}>
                  {q}
                  <ArrowUpRight size={16} />
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => {
          const range =
            m.role === "assistant" &&
            /^(\d{4}-\d{2}-\d{2}) through (\d{4}-\d{2}-\d{2})/.exec(m.content);
          return (
            <article
              className={
                m.role === "assistant"
                  ? "notice chat-message"
                  : "notice chat-message chat-user"
              }
              key={m.id || i}
            >
              <b>{m.role === "user" ? "You" : "AI Copilot"}</b>
              {m.source && <span className="source-tag"> · {m.source}</span>}
              {m.copilot?.cards && m.id ? (
                <Result data={m.copilot} id={m.id} />
              ) : (
                <p style={{ whiteSpace: "pre-wrap" }}>{m.content}</p>
              )}
              {m.role === "assistant" && i === messages.length - 1 && (
                <Playback text={m.content} />
              )}
              {m.role === "assistant" && (
                <div className="actions">
                  {range && (
                    <Link
                      className="source-link"
                      href={"/calendar?date=" + range[2]}
                    >
                      Open source range in calendar
                    </Link>
                  )}
                  <button
                    className="button"
                    aria-label="Copy response"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(m.content)
                        .catch(() => setError("Clipboard unavailable."))
                    }
                  >
                    <Copy size={15} />
                  </button>
                </div>
              )}
            </article>
          );
        })}
        {busy && (
          <div role="status" className="notice">
            <div className="dashhead">
              <b className="au-busy">
                {draft
                  ? "RoutineOS coach"
                  : workflow || "Checking your records…"}
              </b>
              <button type="button" className="button" onClick={stopReply}>
                <Square size={14} /> Stop
              </button>
            </div>
            <p style={{ whiteSpace: "pre-wrap" }}>{draft}</p>
          </div>
        )}
        {configured === null && !error && (
          <p className="notice" role="status">
            Checking coach availability…
          </p>
        )}
        {configured === true && (
          <p className="notice">
            Language model · {provider === "gemini" ? "Gemini" : "OpenAI"}
            {replyMode === "local" && " · This reply used the local coach"}
          </p>
        )}
        {configured === false && (
          <p className="notice">
            Local coach · Answers use your verified records and supported
            question patterns.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {configured && (
          <label className="cp-permit">
            <input
              type="checkbox"
              aria-label="Allow external questions"
              checked={external}
              disabled={busy}
              onChange={(e) => permit(e.target.checked)}
            />{" "}
            Allow this provider to receive questions, dates and fact identifiers
            in this chat. Local tools stay private. Clear to return to local
            only.
          </label>
        )}
        {!busy && (
          <Voice
            insert={(text) => {
              permit(false);
              setInput(text);
            }}
            lock={lock}
          />
        )}
        <form
          className="stack compose"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label>
            Your question
            <textarea
              placeholder="Ask about your routine, goals or plans…"
              rows={3}
              maxLength={2000}
              readOnly={busy}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          <div className="actions">
            {!busy && (
              <>
                <button
                  className="cta"
                  disabled={
                    configured === null ||
                    listening ||
                    updating ||
                    !input.trim()
                  }
                >
                  <Send size={15} /> {error ? "Retry" : "Ask coach"}
                </button>
                {configured && error && input.trim() && (
                  <button
                    type="button"
                    className="button"
                    disabled={updating}
                    onClick={() => send(true)}
                  >
                    Ask local coach instead
                  </button>
                )}
              </>
            )}
          </div>
        </form>
      </section>
      {action && (
        <Dialog
          title={
            action === "rename" ? "Rename conversation" : "Delete conversation"
          }
          onClose={() => {
            if (!updating) setAction(null);
          }}
        >
          <form
            className="panel stack"
            onSubmit={(event) => {
              event.preventDefault();
              void manage();
            }}
          >
            <h2>
              {action === "rename"
                ? "Rename conversation"
                : "Delete this conversation?"}
            </h2>
            {action === "rename" ? (
              <label>
                Conversation title
                <input
                  required
                  maxLength={100}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
            ) : (
              <p>Its messages will be removed.</p>
            )}
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={updating}
                onClick={() => setAction(null)}
              >
                Cancel
              </button>
              <button
                className="cta"
                disabled={updating || (action === "rename" && !title.trim())}
              >
                {action === "rename" ? "Save title" : "Delete conversation"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
