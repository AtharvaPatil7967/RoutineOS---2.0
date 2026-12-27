import { useState } from "react";
import { activities, evidence, plus, ratings } from "@/lib/learningContract";
import { prioritize, progress } from "@/lib/learningProgress";
import { fieldValues, type Props, type ResponseData } from "./Studio";
export function Evidence({ d, id, save }: Props) {
  const [ref, set] = useState(""),
    s = d.sessions.find((x) => x.ref === ref);
  const row = d.rows.find((x) => x.id === id)!;
  return (
    <div className="ls-pair">
      <form
        className="ls-card"
        onSubmit={async (e) => {
          const f = e.currentTarget,
            v = fieldValues(e);
          const r = await save({
            action: "activity",
            nodeId: id,
            item: {
              category: v.category,
              minutes: s?.minutes ?? +v.minutes,
              date: s?.date ?? v.date,
              completed: v.completed === "yes",
              evidence: v.evidence,
              note: v.note,
              task: v.task || undefined,
              origin: s?.origin ?? "author",
              ref: s?.ref,
            },
          });
          if (r) {
            set("");
            f.reset();
          }
        }}
      >
        <h3>Record an activity</h3>
        <label>
          Time source
          <select value={ref} onChange={(e) => set(e.target.value)}>
            <option value="">New activity only</option>
            {d.sessions.map((x) => (
              <option key={x.ref} value={x.ref}>
                {x.date} · {x.origin} · {x.minutes} min
              </option>
            ))}
          </select>
        </label>
        <p>
          Link an existing session once. This log never adds minutes to your
          daily routine.
        </p>
        {!s && (
          <div className="ls-pair">
            <label>
              Date
              <input
                name="date"
                type="date"
                required
                max={d.day}
                defaultValue={d.day}
              />
            </label>
            <label>
              Minutes
              <input
                type="number"
                required
                name="minutes"
                defaultValue={25}
                min={1}
                max={1440}
              />
            </label>
          </div>
        )}
        <label>
          Activity type
          <select name="category">
            {activities.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="completed">
            <option value="no">In progress</option>
            <option value="yes">Completed</option>
          </select>
        </label>
        <label>
          Evidence type
          <select name="evidence">
            {evidence.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <p>
          For practical, project or milestone evidence, select a completed
          practice, implementation or problem-solving activity and describe what
          you verified.
        </p>
        <label>
          Result or artifact reference
          <textarea name="note" maxLength={360} />
        </label>
        {!!row.tasks.length && (
          <label>
            Linked task
            <select name="task">
              <option value="">None</option>
              {row.tasks.map((t) => (
                <option key={t} value={t}>
                  {d.network.nodes.find((n) => n.id === t)?.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className="primary">Save activity</button>
      </form>
      <section className="ls-card">
        <h3>Evidence history</h3>
        <p>
          {row.minutes} min · {row.assessed} scored assessments · {row.recalls}{" "}
          recall ratings
        </p>
        <p>
          Activities are user-reported. Only scored attempts in Assessments
          count toward a test rule.
        </p>
        {d.observations
          .filter((x) => x.nodeId === id)
          .map((x) => (
            <details key={x.id}>
              <summary>
                {x.date} · {x.category} · {x.verification}
              </summary>
              <p>
                {x.method} · {x.result}
              </p>
              <small>
                {x.source} · {x.id} · {x.reference}
              </small>
              <p>{x.limitation}</p>
            </details>
          ))}
        <h4>Activity log</h4>
        {d.activities
          .filter((x) => x.nodeId === id)
          .reverse()
          .map((x) => (
            <details key={x.id}>
              <summary>
                {x.date} · {x.item.category} · {x.item.minutes} min · {x.state}
              </summary>
              <p>
                {x.item.evidence} ·{" "}
                {x.item.completed ? "Completed" : "In progress"} ·{" "}
                {x.item.origin} · {x.item.note}
              </p>
              <small>
                {x.id} · {x.ref ?? "No session link"} ·{" "}
                {x.item.task ?? "No task link"}
              </small>
              {x.state === "current" && (
                <button
                  onClick={() => {
                    if (confirm("Withdraw activity from progress?"))
                      void save({
                        action: "void",
                        id: x.id,
                        version: x.version,
                      });
                  }}
                >
                  Withdraw activity
                </button>
              )}
            </details>
          ))}
      </section>
    </div>
  );
}
const steps = (s: string) => s.split(",").map(Number);
export function Reviews({ d, id, save, choose }: Props) {
  const [active, start] = useState(""),
    [filter, set] = useState("");
  const items = d.reviews
    .filter((x) => !filter || x.nodeId === filter)
    .sort((a, b) => a.date.localeCompare(b.date));
  const open = items.filter((x) => x.state === "current");
  return (
    <div className="ls-grid">
      <section className="ls-card">
        <h3>Revision queue</h3>
        <label>
          Topic filter
          <select value={filter} onChange={(e) => set(e.target.value)}>
            <option value="">All topics</option>
            {d.rows.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <p>
          {open.filter((x) => x.date <= d.day).length} due through today ·{" "}
          {open.reduce((s, x) => s + x.item.minutes, 0)} min across the queue
        </p>
        {items.map((x) => {
          const r = x.item,
            when =
              x.date === d.day
                ? "Today"
                : x.date < d.day
                  ? "Ready"
                  : "Upcoming",
            current = x.state === "current";
          return (
            <article key={x.id} className="ls-item">
              <small className={x.date <= d.day && current ? "warm" : ""}>
                {current ? when : "Dismissed"} · {x.date} · {r.minutes} min
              </small>
              <h4>{d.rows.find((t) => t.id === x.nodeId)?.label}</h4>
              {current &&
                (active === x.id ? (
                  <form
                    onSubmit={async (e) => {
                      const v = fieldValues(e);
                      if (
                        await save({
                          action: "rate",
                          id: x.id,
                          version: x.version,
                          outcome: v.outcome,
                          due: v.due || undefined,
                          intervals: steps(v.intervals),
                        })
                      )
                        start("");
                    }}
                  >
                    <h3>{r.prompt}</h3>
                    <label>
                      Outcome
                      <select aria-label="Outcome" name="outcome" required>
                        <option value="">Choose outcome</option>
                        {ratings
                          .filter((a) => a !== "Missed" || x.date <= d.day)
                          .map((a) => (
                            <option key={a}>{a}</option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Intervals in days
                      <input
                        required
                        name="intervals"
                        defaultValue={r.intervals.join(", ")}
                      />
                    </label>
                    <label>
                      Override next date · required to reschedule
                      <input type="date" name="due" min={d.day} />
                    </label>
                    <div className="ls-line">
                      <button className="primary">Save outcome</button>
                      <button type="button" onClick={() => start("")}>
                        Close
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={() => {
                      choose(x.nodeId);
                      start(x.id);
                    }}
                  >
                    Start review
                  </button>
                ))}
              <details>
                <summary>History · {r.history.length}</summary>
                {d.collection && current && (
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Propose these intervals as a preference in Memory for 30 days?",
                        )
                      )
                        void save(
                          {
                            action: "write",
                            input: {
                              topic: "Knowledge",
                              value:
                                "I prefer review intervals of " +
                                r.intervals.join(", ") +
                                " days.",
                              context: "all",
                              days: 30,
                            },
                          },
                          true,
                        );
                    }}
                  >
                    Propose intervals to Memory
                  </button>
                )}
                <p>{r.prompt}</p>
                {r.history.map((h, i) => (
                  <p key={i}>
                    {h.at} · {h.outcome} · {h.previous} → {h.due} ·{" "}
                    {h.intervals.join(", ")} days
                  </p>
                ))}
              </details>
            </article>
          );
        })}
      </section>
      <form
        className="ls-card"
        onSubmit={async (e) => {
          const f = e.currentTarget,
            v = fieldValues(e);
          if (
            await save({
              action: "review",
              nodeId: id,
              prompt: v.prompt,
              minutes: +v.minutes,
              due: v.due || undefined,
              intervals: steps(v.intervals),
            })
          ) {
            f.reset();
            set("");
          }
        }}
      >
        <h3>New review</h3>
        <p>{d.rows.find((x) => x.id === id)?.label}</p>
        <label>
          Recall prompt
          <textarea name="prompt" maxLength={360} required />
        </label>
        <label>
          Estimated minutes
          <input
            name="minutes"
            type="number"
            min={1}
            max={90}
            defaultValue={5}
            required
          />
        </label>
        <label>
          Intervals · increasing days
          <input name="intervals" defaultValue="1, 3, 7, 14, 30" required />
        </label>
        <label>
          First review · optional override
          <input name="due" type="date" min={d.day} />
        </label>
        <p>
          Full advances one step. Partial steps back. Again restarts. Missed
          moves to tomorrow. These editable defaults do not predict forgetting.
        </p>
        <button className="primary">Add review</button>
      </form>
    </div>
  );
}
export function Plan({ d, save }: Props) {
  const [budget, change] = useState(45),
    [proposal, set] = useState<ResponseData>();
  return (
    <div className="ls-pair">
      <form
        className="ls-card"
        onSubmit={async (e) => {
          const v = fieldValues(e);
          set(
            await save({
              action: "propose",
              budget,
              day: plus(d.day, 1),
              memory: v.memory || undefined,
            }),
          );
        }}
      >
        <h3>Tomorrow · {plus(d.day, 1)}</h3>
        <label>
          Time budget in minutes
          <input
            type="number"
            required
            min={1}
            max={180}
            value={budget || ""}
            onChange={(e) => {
              change(+e.target.value);
              set(undefined);
            }}
          />
        </label>
        {!!d.preferences.length && (
          <label>
            Approved preference
            <select name="memory" onChange={() => set(undefined)}>
              <option value="">No memory</option>
              {d.preferences.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <p>
          Phase 7 checks existing tasks, commitments and protected rest. Review
          the proposal in Planner before applying any change.
        </p>
        <button className="primary">Generate preview</button>
        {proposal?.proposal && (
          <a
            href={
              "/planner?optimize=1&date=" +
              proposal.date +
              "&proposal=" +
              proposal.proposal
            }
          >
            Review pending proposal in Planner →
          </a>
        )}
      </form>
      <section className="ls-card">
        <h3>
          {proposal ? "Proposed additions" : "Shortlist through tomorrow"}
        </h3>
        <p>
          Due date first, then priority, objective deadline, incorrect answers
          and record ID. Blocked work waits.
        </p>
        {(
          proposal?.plan ??
          prioritize(progress(d, plus(d.day, 1)).candidates, budget)
        ).map((x) => (
          <div className="ls-item" key={x.id}>
            <b>
              {x.label} · {x.minutes} min
            </b>
            <p>{x.reason}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
