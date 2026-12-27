"use client";
import Link from "next/link";
import { PalettePicker } from "./Palette";
import { useState } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import Brand from "@/components/Brand";
import { useAuth } from "@/context/AuthContext";
import { Input, Button, Form } from "./Controls";
export default function Access({
  register = false,
  demo = false,
}: {
  register?: boolean;
  demo?: boolean;
}) {
  const auth = useAuth();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);
  async function submit(form?: FormData) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const email = String(form?.get("email")),
        password = String(form?.get("password"));
      const result = await (!form
        ? auth.loginDemo()
        : register
          ? auth.register(email, password, String(form.get("name")))
          : auth.login(email, password));
      if (result.error) setError(result.error);
    } catch {
      setError(
        "Could not reach RoutineOS. Check your connection and try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="access">
      <div className="access-grid">
        <aside>
          <Link href="/">
            <Brand />
          </Link>
          <div>
            <p className="os-kicker">Personal Intelligence System</p>
            <p>
              Make room for
              <br />
              what matters.
            </p>
          </div>
        </aside>
        <section className="os-stack">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <Form
            aria-busy={pending}
            onSubmit={(e) => {
              e.preventDefault();
              void submit(new FormData(e.currentTarget));
            }}
          >
            {register && (
              <Input
                name="name"
                label="Your name"
                required
                autoComplete="name"
                maxLength={120}
              />
            )}
            <Input
              name="email"
              type="email"
              label="Email address"
              required
              autoComplete="email"
              maxLength={254}
            />
            <div className="password-wrap">
              <Input
                label="Password"
                name="password"
                type={show ? "text" : "password"}
                required
                minLength={register ? 6 : undefined}
                autoComplete={register ? "new-password" : "current-password"}
              />
              <button
                type="button"
                className="os-icon"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {register && (
              <small>Use at least 6 characters, up to 72 bytes.</small>
            )}
            {error && <p role="alert">{error}</p>}
            <Button type="submit" disabled={pending}>
              {pending
                ? "Please wait…"
                : register
                  ? "Create account"
                  : "Sign In"}{" "}
              <ArrowRight size={16} />
            </Button>
          </Form>
          <p>
            {register ? "Already have an account?" : "New to RoutineOS?"}{" "}
            <Link href={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
          {demo && (
            <>
              <hr />
              <small>
                Isolated local preview · Creates a separate demo workspace.
              </small>
              <Button
                disabled={pending}
                tone="secondary"
                onClick={() => submit()}
              >
                One-Click Demo Login
              </Button>
            </>
          )}
          <PalettePicker />
        </section>
      </div>
    </main>
  );
}
