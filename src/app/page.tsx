"use client";
import { PalettePicker } from "@/components/ui/Palette";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Timer,
  Sparkles,
  BookOpen,
  Moon,
  Activity,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Brand from "@/components/Brand";
import WeekStrip from "@/components/WeekStrip";
export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState("Overview");
  useEffect(() => {
    if (user && !loading) router.replace("/dashboard");
  }, [user, loading, router]);
  return (
    <div className="landing">
      <header className="marketnav">
        <Brand />
        <nav>
          <a href="#workspace">Workspace</a>
          <a href="#features">Features</a>
          <Link href="/login">Sign in</Link>
          <Link className="cta" href="/register">
            Get started <ArrowRight size={15} />
          </Link>
        </nav>
      </header>
      <main>
        <div className="hero">
          <div>
            <div className="eyebrow">
              <i className="statusdot" /> Personal Intelligence System
            </div>
            <h1>
              Find your
              <br />
              <em>daily rhythm.</em>
            </h1>
            <p>
              Bring study, movement, sleep, and personal time into one place.
              See what works and plan a day you can follow.
            </p>
            <div className="actions">
              <Link className="cta" href="/register">
                Create your workspace <ArrowRight size={16} />
              </Link>
              <a href="#workspace" className="quiet">
                Explore the workspace ↓
              </a>
            </div>
          </div>
          <div
            className="cover-art"
            role="img"
            aria-label="Teal and violet ribbons of aurora light"
          >
            <div className="art-caption">
              <Compass size={20} /> <span>RoutineOS / Aurora</span>
            </div>
          </div>
        </div>
        <section id="workspace" className="workspace-preview">
          <div className="preview-top">
            <span className="eyebrow">
              <i className="statusdot" /> Workspace preview · Example data
            </span>
            <div className="tabs">
              {["Overview", "Planning"].map((x) => (
                <button
                  key={x}
                  aria-pressed={tab === x}
                  onClick={() => setTab(x)}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="preview-content">
            <div>
              <h2>
                {tab === "Overview" ? "Your daily overview" : "Your daily plan"}
              </h2>
              <p>
                {tab === "Overview"
                  ? "A new workspace starts with your first entry."
                  : "Set aside time for what matters tomorrow."}
              </p>
              <div className="preview-metrics">
                {[
                  [BookOpen, "Study"],
                  [Moon, "Sleep"],
                  [Activity, "Movement"],
                ].map(([I, label]) => {
                  const Icon = I as typeof BookOpen;
                  return (
                    <div key={String(label)}>
                      <Icon size={17} />
                      <span>{String(label)}</span>
                      <b>—</b>
                    </div>
                  );
                })}
              </div>
            </div>
            {tab === "Overview" ? (
              <WeekStrip
                hours={null}
                days={["M", "T", "W", "T", "F", "S", "S"].map((label) => ({
                  label,
                  hours: null,
                }))}
              />
            ) : (
              <div className="weekstrip">
                <CalendarDays />
                <h3>Tomorrow</h3>
                <p>Your planned study, exercise and rest appear here.</p>
                <Link href="/register" className="quiet">
                  Start planning →
                </Link>
              </div>
            )}
          </div>
        </section>
        <section id="features" className="feature-row">
          {[
            [
              CalendarDays,
              "Track your day",
              "Keep a calendar of routines and compare plans with actual activity.",
            ],
            [
              Sparkles,
              "Ask your coach",
              "Ask about a period in your history and see the records behind the answer.",
            ],
            [
              Timer,
              "Make time to focus",
              "Choose a subject, start a timer, and review your session before logging it.",
            ],
          ].map(([I, title, copy]) => {
            const Icon = I as typeof Timer;
            return (
              <article key={String(title)}>
                <Icon />
                <h3>{String(title)}</h3>
                <p>{String(copy)}</p>
              </article>
            );
          })}
        </section>
      </main>
      <footer>
        <PalettePicker />
        <Brand />
        <Link href="/login">Sign in →</Link>
      </footer>
    </div>
  );
}
