import { useState } from "react";
import {
  kinds,
  manual,
  type Question,
  type Mark,
} from "@/lib/learningContract";
import type { Quiz } from "@/lib/learningProgress";
import type { Props } from "./Studio";

const blank = (): Question => ({
  kind: "exact",
  key: "",
  prompt: "",
  choices: [],
});
function Author({
  save,
  id,
  previous,
  close,
}: {
  save: Props["save"];
  id: string;
  previous?: Quiz;
  close: () => void;
}) {
  const [questions, set] = useState<Question[]>(
    previous?.item.questions.map((x) => ({ ...x, key: "" })) ?? [blank()],
  );
  return (
    <form
      className="ls-card"
      onSubmit={async (e) => {
        e.preventDefault();
        const title = new FormData(e.currentTarget).get("title");
        const res = await save({
          action: "quiz",
          title,
          nodeId: id,
          previous: previous?.id,
          questions: questions.map((q) => ({
            ...q,
            choices: q.choices.map((c) => c.trim()).filter(Boolean),
          })),
        });
        if (res) close();
      }}
    >
      <h3>
        {previous ? "Replace with a new version" : "Author an assessment"}
      </h3>
      <p>
        Enter your own questions. New versions keep old results separate.
        Re-enter all keys to publish a revision.
      </p>
      <label>
        Assessment title
        <input
          name="title"
          required
          maxLength={100}
          defaultValue={previous?.item.title}
        />
      </label>
      {questions.map((q, i) => {
        const patch = (data: Partial<Question>) =>
          set(questions.map((x, j) => (i === j ? { ...q, ...data } : x)));
        return (
          <fieldset key={i}>
            <legend>Question {i + 1}</legend>
            <label>
              Format
              <select
                value={q.kind}
                onChange={(e) =>
                  patch({
                    ...blank(),
                    prompt: q.prompt,
                    kind: e.target.value as Question["kind"],
                  })
                }
              >
                {kinds.map((k, i) => (
                  <option key={k} value={k}>
                    {
                      [
                        "Multiple choice",
                        "True or false",
                        "Exact answer",
                        "Recall prompt",
                        "Open response",
                      ][i]
                    }
                  </option>
                ))}
              </select>
            </label>
            <label>
              Prompt
              <input
                required
                maxLength={360}
                value={q.prompt}
                onChange={(e) => patch({ prompt: e.target.value })}
              />
            </label>
            {q.kind === "choice" && (
              <label>
                Options · 2–6, one per line
                <textarea
                  required
                  value={q.choices.join("\n")}
                  onChange={(e) =>
                    patch({ choices: e.target.value.split("\n"), key: "" })
                  }
                />
              </label>
            )}
            <label>
              {manual(q.kind) ? "Self-evaluation rubric" : "Correct answer"}
              {["boolean", "choice"].includes(q.kind) ? (
                <select
                  required
                  value={q.key}
                  onChange={(e) => patch({ key: e.target.value })}
                >
                  <option value="">Select key</option>
                  {(q.kind === "boolean" ? ["True", "False"] : q.choices)
                    .filter(Boolean)
                    .map((c, j) => (
                      <option key={j}>{c}</option>
                    ))}
                </select>
              ) : (
                <input
                  required
                  maxLength={360}
                  value={q.key}
                  onChange={(e) => patch({ key: e.target.value })}
                />
              )}
            </label>
            {questions.length > 1 && (
              <button
                type="button"
                onClick={() => set(questions.filter((_, j) => i !== j))}
              >
                Remove question
              </button>
            )}
          </fieldset>
        );
      })}
      <div className="ls-line">
        <button
          disabled={questions.length >= 15}
          type="button"
          onClick={() => set([...questions, blank()])}
        >
          Add question
        </button>
        <button className="primary">Publish version</button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
function Take({
  quiz,
  save,
  close,
  go,
}: {
  quiz: Quiz;
  save: Props["save"];
  close: () => void;
  go: Props["go"];
}) {
  const { questions, title, revision } = quiz.item;
  const [token] = useState(() => crypto.randomUUID()),
    [i, move] = useState(0);
  const [answers, answer] = useState<string[]>(questions.map(() => "")),
    [ratings, rate] = useState(answers);
  const [result, show] = useState<{ mark: Mark; corrections: string[] }>();
  const q = questions[i];
  if (result) {
    const { mark, corrections } = result;
    return (
      <section className="ls-card">
        <small>
          Submitted · {title} · v{revision}
        </small>
        <h3>{summary(mark)}</h3>
        <p>
          {mark.correct} correct · {mark.incorrect} incorrect ·{" "}
          {mark.unanswered} blank. Self-ratings are separate.
        </p>
        {questions.map((x, j) => (
          <div className="ls-item" key={j}>
            <b>{x.prompt}</b>
            <p>
              {answers[j] || "No answer"} · {mark.results[j]}
            </p>
            <p>
              {manual(x.kind) ? "Rubric" : "Key"} · {corrections[j]}
            </p>
          </div>
        ))}
        <div className="ls-line">
          <button className="primary" onClick={() => go("Reviews")}>
            Create a review
          </button>
          <button onClick={close}>Back to library</button>
        </div>
      </section>
    );
  }
  const set = (v: string) => {
    answer(answers.map((x, j) => (i === j ? v : x)));
    if (!v.trim()) rate(ratings.map((x, j) => (i === j ? "" : x)));
  };
  const missing = questions.some(
    (x, j) => manual(x.kind) && answers[j].trim() && !ratings[j],
  );
  return (
    <section className="ls-card">
      <small>
        Version {revision} · {questions.length} questions
      </small>
      <h3>{title}</h3>
      <p>
        Answer from memory. Blank scored questions stay in the denominator. Rate
        your own recall and open responses. Keys appear after submission.
      </p>
      <div className="ls-line">
        {questions.map((_, j) => (
          <button
            key={j}
            aria-label={"Question " + (j + 1)}
            aria-pressed={j === i}
            onClick={() => move(j)}
          >
            {j + 1}
            {answers[j] ? " ✓" : ""}
          </button>
        ))}
      </div>
      <fieldset key={i}>
        <legend>
          {i + 1}. {q.prompt}
        </legend>
        {["choice", "boolean"].includes(q.kind) ? (
          (q.kind === "boolean" ? ["True", "False"] : q.choices).map((c) => (
            <label className="ls-radio" key={c}>
              <input
                type="radio"
                name="answer"
                checked={answers[i] === c}
                onChange={() => set(c)}
              />
              {c}
            </label>
          ))
        ) : (
          <label>
            Your answer
            <textarea
              autoComplete="off"
              maxLength={800}
              value={answers[i]}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        )}
        {manual(q.kind) && (
          <label>
            Self-evaluation
            <select
              disabled={!answers[i].trim()}
              value={ratings[i]}
              onChange={(e) =>
                rate(ratings.map((x, j) => (j === i ? e.target.value : x)))
              }
            >
              <option value="">Choose a rating</option>
              <option>Full</option>
              <option>Partial</option>
              <option>Again</option>
            </select>
          </label>
        )}
      </fieldset>
      <div className="ls-line">
        <button onClick={() => set("")}>Clear answer</button>
        {i + 1 < questions.length ? (
          <button className="primary" onClick={() => move(i + 1)}>
            Next question
          </button>
        ) : (
          <button
            className="primary"
            disabled={missing}
            onClick={async () => {
              const r = await save({
                action: "attempt",
                token,
                quiz: quiz.id,
                answers,
                ratings,
              });
              if (r) show(r);
            }}
          >
            Submit answers
          </button>
        )}
        <button onClick={close}>Exit</button>
      </div>
      {missing && <p>Choose a self-rating for each written response.</p>}
    </section>
  );
}
function summary(m: Mark) {
  return m.percent === null
    ? "No objective score"
    : m.correct +
        " / " +
        m.total +
        " · " +
        Number(m.percent.toFixed(1)) +
        "% objectively scored";
}
export function Assessments({ d, id, save, go }: Props) {
  const [author, edit] = useState<Quiz | null>(),
    [quiz, take] = useState<Quiz>();
  const close = () => {
    edit(undefined);
    take(undefined);
  };
  if (author !== undefined)
    return <Author previous={author ?? undefined} {...{ id, save, close }} />;
  if (quiz) return <Take {...{ quiz, save, close, go }} />;
  return (
    <div className="ls-stack">
      <div className="ls-line">
        <h3>Assessment library</h3>
        <button className="primary" onClick={() => edit(null)}>
          New assessment
        </button>
      </div>
      {d.quizzes
        .filter((x) => x.nodeId === id)
        .reverse()
        .map((x) => {
          const t = d.trends.find((q) => q.id === x.id)!;
          return (
            <article className="ls-card" key={x.id}>
              <small>
                Version {x.item.revision} · {x.item.questions.length} questions
                · {x.state}
              </small>
              <h3>{x.item.title}</h3>
              {x.state === "current" && (
                <div className="ls-line">
                  <button className="primary" onClick={() => take(x)}>
                    Start assessment
                  </button>
                  <button onClick={() => edit(x)}>Revise questions</button>
                </div>
              )}
              <p>
                {t.later === null
                  ? "Two scored submissions on this version are needed for comparison."
                  : "First " +
                    t.first?.toFixed(1) +
                    "% → latest " +
                    t.later.toFixed(1) +
                    "% over " +
                    t.elapsed +
                    " days · range " +
                    t.spread?.toFixed(1) +
                    " points. Practice effects and difficulty are uncontrolled."}
              </p>
              {d.attempts
                .filter((a) => a.ref === x.id)
                .reverse()
                .map((a) => (
                  <details key={a.id}>
                    <summary>
                      {a.date} · {summary(a.item)} · {a.state}
                    </summary>
                    <p>
                      {a.item.attempted} attempted · {a.item.unanswered} blank ·{" "}
                      {a.item.method}
                    </p>
                    {a.item.results.map((r, i) => (
                      <p key={i}>
                        {x.item.questions[i].prompt} · {r}
                      </p>
                    ))}
                    {a.state === "current" && (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              "Withdraw this attempt from progress and comparisons?",
                            )
                          )
                            void save({
                              action: "void",
                              id: a.id,
                              version: a.version,
                            });
                        }}
                      >
                        Withdraw attempt
                      </button>
                    )}
                  </details>
                ))}
            </article>
          );
        })}
      <p>
        For a prospective comparison, choose a scored version in{" "}
        <a href="/experiments">Experiment Lab</a> before activation. Ordinary
        attempts alone cannot establish a strategy effect.
      </p>
    </div>
  );
}
