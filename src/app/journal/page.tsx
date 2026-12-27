"use client";
import { useState } from "react";
import Link from "next/link";
import { shift } from "@/lib/behavior";
import { transitions, type Draft } from "@/lib/lifeContract";
import type { Journal } from "@/lib/lifeJournal";
import { Hero, useLife, now, fields } from "@/components/life/Common";
type Item = Journal["items"][number];
function Writer({
  item,
  library,
  submit,
  cancel,
}: {
  item?: Item;
  library: Journal;
  submit: (draft: Draft, reason: string) => void;
  cancel: () => void;
}) {
  const d = item?.draft,
    revision = item && item.state !== "DRAFT";
  const [method, choose] = useState(d?.method ?? "Manual");
  return (
    <form
      className="li-card"
      onSubmit={(e) => {
        const links = new FormData(e.currentTarget).getAll("links").map(String);
        const {
          title,
          category,
          date,
          review,
          alternatives,
          choice,
          context,
          expectation,
          criteria,
          assumptions,
          reason,
          quiz,
          target,
          why,
        } = fields(e);
        submit(
          {
            title,
            category,
            date,
            review,
            alternatives: alternatives
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean),
            choice,
            context,
            expectation,
            criteria,
            assumptions,
            reason,
            method,
            quiz: quiz || undefined,
            target: target ? +target : undefined,
            links,
          },
          why,
        );
      }}
    >
      <h3>
        {revision ? "Revise decision" : d ? "Edit draft" : "New decision"}
      </h3>
      <p>
        Only you can read this entry. Timeline shows the date and status. The
        graph uses an anonymous reference.
      </p>
      <div className="li-pair">
        <label>
          Decision title
          <input
            name="title"
            required
            maxLength={100}
            defaultValue={d?.title}
          />
        </label>
        <label>
          Category
          <input
            name="category"
            required
            maxLength={40}
            defaultValue={d?.category ?? "Learning"}
          />
        </label>
        <label>
          Decision date
          <input
            name="date"
            type="date"
            required
            defaultValue={revision ? now() : (d?.date ?? now())}
            max={now()}
          />
        </label>
        <label>
          Review date
          <input
            name="review"
            type="date"
            required
            defaultValue={
              revision ? shift(now(), 7) : (d?.review ?? shift(now(), 7))
            }
          />
        </label>
      </div>
      <label>
        Context
        <textarea
          name="context"
          required
          maxLength={600}
          defaultValue={d?.context}
        />
      </label>
      <div className="li-pair">
        <label>
          Alternatives · 2–6, one per line
          <textarea
            name="alternatives"
            required
            placeholder={"Morning practice\nEvening practice"}
            defaultValue={d?.alternatives.join("\n")}
          />
        </label>
        <label>
          Chosen alternative · match one line
          <input
            name="choice"
            required
            maxLength={100}
            defaultValue={d?.choice}
          />
        </label>
      </div>
      <label>
        Reasoning
        <textarea
          name="reason"
          required
          maxLength={600}
          defaultValue={d?.reason}
        />
      </label>
      <label>
        Assumptions · optional
        <input
          name="assumptions"
          maxLength={600}
          defaultValue={d?.assumptions}
        />
      </label>
      <div className="li-pair">
        <label>
          Expected outcome
          <textarea
            name="expectation"
            required
            maxLength={600}
            defaultValue={d?.expectation}
          />
        </label>
        <label>
          Evaluation criteria
          <textarea
            name="criteria"
            required
            maxLength={600}
            defaultValue={d?.criteria}
          />
        </label>
      </div>
      <label>
        Measurement
        <select
          name="method"
          value={method}
          onChange={(e) => choose(e.target.value as Draft["method"])}
        >
          <option>Manual</option>
          <option>Study minutes</option>
          <option>Assessment score</option>
        </select>
      </label>
      {method !== "Manual" && (
        <label>
          {method === "Study minutes"
            ? "Total study minutes through review"
            : "Minimum score %"}
          <input
            type="number"
            name="target"
            required
            min={1}
            max={method === "Study minutes" ? 525600 : 100}
            defaultValue={d?.target}
          />
        </label>
      )}
      {method === "Assessment score" && (
        <label>
          Assessment version
          <select name="quiz" required defaultValue={d?.quiz}>
            <option value="">Choose a scored version</option>
            {library.quizzes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <details>
        <summary>Link graph evidence · up to 12</summary>
        <p>
          Choose existing goals, projects, tasks, skills, strategies or
          findings. Manage available records in{" "}
          <Link href="/memory">Memory and Knowledge</Link>.
        </p>
        <div className="li-list">
          {library.nodes.map((n) => (
            <label className="li-check" key={n.id}>
              <input
                type="checkbox"
                name="links"
                value={n.id}
                defaultChecked={d?.links.includes(n.id)}
              />
              {n.kind} · {n.label}
            </label>
          ))}
        </div>
      </details>
      {revision && (
        <label>
          Why are you revising this decision?
          <textarea name="why" required maxLength={600} />
        </label>
      )}
      <div className="li-line">
        <button className="li-primary">
          {revision ? "Record revision" : "Save draft"}
        </button>
        <button type="button" onClick={cancel}>
          Cancel writing
        </button>
      </div>
    </form>
  );
}
function Detail({ d }: { d: Draft }) {
  return (
    <div className="li-stack">
      <p>{d.context}</p>
      <div className="li-pair">
        {d.alternatives.map((s) => (
          <div className="li-entry" key={s}>
            <small>{s === d.choice ? "CHOSEN" : "ALTERNATIVE"}</small>
            <h4>{s}</h4>
          </div>
        ))}
      </div>
      <p>
        <b>Reasoning</b> · {d.reason}
      </p>
      {d.assumptions && <p>Assumed · {d.assumptions}</p>}
      <div className="li-entry">
        <small>ORIGINAL EXPECTATION</small>
        <h4>{d.expectation}</h4>
        <p>{d.criteria}</p>
        <p>
          {d.method} {d.target && "≥ " + d.target} · {d.date} – {d.review}
        </p>
      </div>
    </div>
  );
}
export default function JournalPage() {
  const { data, feedback, save, busy } = useLife<Journal>({ view: "journal" });
  const [active, pick] = useState(""),
    [editor, edit] = useState(""),
    [filter, set] = useState("All");
  const items =
    data?.items.filter(
      (x) =>
        filter === "All" ||
        (filter === "Due" && x.stage === "AWAITING_REVIEW") ||
        (filter === "Archive" && x.state === "ARCHIVED"),
    ) ?? [];
  const item = items.find((x) => x.id === active) ?? items[0],
    d = item?.draft,
    o = item?.outcome;
  const can = (k: string) => item && transitions[item.state]?.includes(k);
  const ref = item ? { id: item.id, version: item.version } : undefined;
  const patterns = data?.patterns;
  return (
    <div className="work">
      <div className="li-line">
        <h1>Decision Journal</h1>
        <Link href="/daily-log">Daily log →</Link>
      </div>
      <section className="life" aria-label="Decision Journal">
        <Hero
          title="Decisions in context"
          note="Capture your reasons now. Return to the evidence when the review is due."
        >
          <div className="li-line">
            <button className="li-primary" onClick={() => edit("new")}>
              New decision
            </button>
            <small>
              {data?.items.filter((x) => x.stage === "AWAITING_REVIEW")
                .length ?? 0}{" "}
              due for review
            </small>
          </div>
        </Hero>
        {feedback}
        {data && (
          <fieldset disabled={busy} className="li-stack">
            {editor ? (
              <Writer
                key={editor}
                library={data}
                item={editor === "new" ? undefined : item}
                cancel={() => edit("")}
                submit={async (draft, reason) => {
                  const r = await save(
                    editor === "new"
                      ? { action: "create", draft }
                      : {
                          ...ref,
                          action: editor,
                          draft,
                          reason: editor === "revise" ? reason : undefined,
                        },
                  );
                  if (r) {
                    set("All");
                    pick(r.id);
                    edit("");
                  }
                }}
              />
            ) : (
              <div className="li-grid">
                <aside className="li-stack">
                  <div className="li-card">
                    <h3>Decision library</h3>
                    <div className="li-line">
                      {["All", "Due", "Archive"].map((k) => (
                        <button
                          key={k}
                          aria-pressed={filter === k}
                          onClick={() => set(k)}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                    <div className="li-list">
                      {items.map((x) => (
                        <button
                          key={x.id}
                          aria-pressed={x.id === item?.id}
                          onClick={() => pick(x.id)}
                        >
                          {x.draft.title}
                          <small>
                            {x.stage.replaceAll("_", " ")} · {x.draft.review}
                          </small>
                        </button>
                      ))}
                    </div>
                    {!items.length && <p>No entries in this view.</p>}
                  </div>
                  <section className="li-card">
                    <h3>Review patterns</h3>
                    {patterns ? (
                      <>
                        <p>
                          {patterns.reviewed} of {patterns.total} current
                          decisions reviewed · {patterns.revised} revised ·{" "}
                          {patterns.linked} linked
                        </p>
                        {patterns.categories.map((x) => (
                          <small key={x.label}>
                            {x.label} · {x.count}
                          </small>
                        ))}
                      </>
                    ) : (
                      <p>
                        Category counts appear after three active or reviewed
                        decisions.
                      </p>
                    )}
                  </section>
                </aside>
                {item && d ? (
                  <article className="li-card" key={item.id + item.version}>
                    <small>
                      {item.stage.replaceAll("_", " ")} · {d.category} ·{" "}
                      {data.source}
                    </small>
                    <h3>{d.title}</h3>
                    <Detail d={d} />
                    {d.links.map((k) => (
                      <p key={k}>
                        Linked ·{" "}
                        {data.nodes.find((n) => n.id === k)?.label ??
                          "Unavailable"}
                      </p>
                    ))}
                    {item.history.map((x, i) => (
                      <details key={i}>
                        <summary>
                          Previous version {i + 1} · {x.at.slice(0, 10)}
                        </summary>
                        <p>Revision reason · {x.reason}</p>
                        <Detail d={x.draft} />
                        {x.outcome && (
                          <p>
                            {x.outcome.status} · {x.outcome.observation} ·{" "}
                            {x.outcome.execution}
                          </p>
                        )}
                      </details>
                    ))}
                    {d.method !== "Manual" && (
                      <div className="li-entry">
                        <b>Current comparison · {item.evaluation.status}</b>
                        <p>
                          {item.evaluation.result ?? "No measurement"} ·{" "}
                          {item.evaluation.limit}
                        </p>
                        <details>
                          <summary>Source references</summary>
                          <p>{item.evaluation.refs.join(" · ") || "None"}</p>
                        </details>
                      </div>
                    )}
                    {o && (
                      <>
                        <h4>Recorded outcome · {o.status}</h4>
                        <p>{o.observation}</p>
                        <p>
                          Execution · {o.execution} · {o.at.slice(0, 10)}
                        </p>
                        <p>{o.limit}</p>
                        {item.stale && (
                          <strong>
                            Evidence has changed since this review. Treat the
                            recorded result as historical.
                          </strong>
                        )}
                      </>
                    )}
                    {can("outcome") && (
                      <form
                        onSubmit={(e) => {
                          const v = fields(e);
                          void save({ ...ref, action: "outcome", ...v });
                        }}
                      >
                        <label>
                          Outcome observations
                          <textarea
                            name="observation"
                            required
                            maxLength={600}
                          />
                        </label>
                        <label>
                          Execution
                          <select name="execution">
                            <option>Unknown</option>
                            <option>Followed</option>
                            <option>Partly followed</option>
                            <option>Not followed</option>
                          </select>
                        </label>
                        {d.method === "Manual" && (
                          <label>
                            Criterion result
                            <select name="rating">
                              <option>Inconclusive</option>
                              <option>Met</option>
                              <option>Not met</option>
                              <option>Insufficient data</option>
                            </select>
                          </label>
                        )}
                        <button className="li-primary">Record outcome</button>
                      </form>
                    )}
                    <div className="li-line">
                      {can("edit") && (
                        <button onClick={() => edit("edit")}>Edit draft</button>
                      )}
                      {can("decide") && (
                        <button
                          className="li-primary"
                          onClick={() => save({ ...ref, action: "decide" })}
                        >
                          Confirm decision
                        </button>
                      )}
                      {can("revise") && (
                        <button onClick={() => edit("revise")}>
                          Revise decision
                        </button>
                      )}
                      {can("cancel") && (
                        <button
                          onClick={() => save({ ...ref, action: "cancel" })}
                        >
                          Cancel decision
                        </button>
                      )}
                      {can("archive") && (
                        <button
                          onClick={() => save({ ...ref, action: "archive" })}
                        >
                          Archive
                        </button>
                      )}
                      {can("candidate") &&
                        data.collection &&
                        o?.status === "Met" &&
                        o.method === "Manual" &&
                        o.execution === "Followed" && (
                          <button
                            onClick={() =>
                              save(
                                { ...ref, action: "candidate" },
                                "Proposed for confirmation in Memory. No journal text was copied.",
                              )
                            }
                          >
                            Propose result to Memory
                          </button>
                        )}
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              "Permanently delete this decision, history and linked candidate?",
                            )
                          )
                            void save(
                              { ...ref, action: "delete", confirm: "DELETE" },
                              "Decision deleted.",
                            );
                        }}
                      >
                        Delete decision
                      </button>
                    </div>
                  </article>
                ) : (
                  <div className="li-card">
                    <h3>Start with a choice</h3>
                    <p>
                      Compare two alternatives and choose a future review date.
                      No private reasoning is shown on the Command Center.
                    </p>
                  </div>
                )}
              </div>
            )}
          </fieldset>
        )}
      </section>
    </div>
  );
}
