"use client";
import { useState, useEffect, createContext, useContext } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Clock3,
  LogOut,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  PalettePicker,
  applyPalette,
  type Palette,
} from "@/components/ui/Palette";
import Brand from "@/components/Brand";
import dynamic from "next/dynamic";
const RoutineModal = dynamic(() => import("@/components/modals/RoutineModal"));
import Reminders from "@/components/Reminders";
import { Drawer, Dropdown } from "@/components/ui/Controls";
import {
  actionLabel,
  activeWorkspace,
  destinations,
  sections,
  type Workspace,
} from "./navigation";
import CommandPalette, { type Command } from "./CommandPalette";

type Appearance = "dark" | "light" | "system";
const themes = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["system", "System", Monitor],
] as const;
const Preferences = createContext<{
  theme: Appearance;
  changeTheme: (v: Appearance, palette?: Palette) => void;
  saving: boolean;
} | null>(null);
export function AppearanceOptions() {
  const state = useContext(Preferences);
  if (!state) return null;
  return (
    <section className="panel stack">
      <h2>Appearance</h2>
      <PalettePicker
        saving={state.saving}
        onPick={(key) =>
          state.changeTheme(key === "daylight" ? "light" : "dark", key)
        }
      />
      <div className="tabs">
        {themes.map(([v, title, Icon]) => (
          <button
            type="button"
            key={v}
            disabled={state.saving}
            aria-pressed={state.theme === v}
            onClick={() => state.changeTheme(v)}
          >
            <Icon size={16} />
            {title}
          </button>
        ))}
      </div>
      <p>
        System follows your device, using Daylight Studio in light mode and your
        last dark palette in dark mode. The dark palette stays on this browser.
        Motion follows your device settings.
      </p>
    </section>
  );
}
function applyTheme(theme: Appearance) {
  document.documentElement.dataset.theme =
    theme === "system"
      ? matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : theme;
}

function NavItem({
  item,
  path,
  close,
}: {
  item: Workspace;
  path: string;
  close: () => void;
}) {
  const active = activeWorkspace(path) === item;
  const [expanded, setExpanded] = useState(active);
  if (item.status === "planned")
    return (
      <span className="os-planned" title={item.label + " · Planned"}>
        <item.icon size={18} />
        <span>{item.label}</span>
        <Clock3 size={13} aria-label="Planned" />
      </span>
    );
  return (
    <>
      <div className="os-nav-row" data-current={active}>
        <Link
          title={item.label}
          aria-label={item.label}
          aria-current={item.href === path ? "page" : undefined}
          href={item.href}
          onClick={close}
        >
          <item.icon size={18} />
          <span>{item.label}</span>
        </Link>
        {item.pages && (
          <button
            type="button"
            className="os-icon"
            aria-label={item.label + " pages"}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDown size={15} />
          </button>
        )}
      </div>
      {item.pages && expanded && (
        <div className="os-subnav">
          {[item, ...item.pages].map(
            (child) =>
              child.href && (
                <Link
                  key={child.href}
                  href={child.href}
                  aria-current={child.href === path ? "page" : undefined}
                  onClick={close}
                >
                  {actionLabel(child)}
                </Link>
              ),
          )}
        </div>
      )}
    </>
  );
}

function Navigation({ path, close }: { path: string; close: () => void }) {
  return (
    <nav aria-label="Workspaces" className="os-nav">
      {sections.map((section) => (
        <div className="os-group" key={section.name}>
          <div className="os-kicker">{section.name}</div>
          {section.links.map((item) => (
            <NavItem key={item.label} item={item} path={path} close={close} />
          ))}
        </div>
      ))}
      <div className="os-planned-key">
        <Clock3 size={13} /> Planned workspace
      </div>
    </nav>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const { user, loading, logout } = useAuth();
  const isPublic = ["/", "/login", "/register"].includes(path);
  const [overlay, setOverlay] = useState<"menu" | "commands" | "entry" | null>(
    null,
  );
  const [compact, setCompact] = useState(false);
  const [theme, setTheme] = useState<Appearance>("dark");
  const [readyOwner, setReadyOwner] = useState("");
  const [saving, setSaving] = useState(false);
  const [warning, setWarning] = useState("");
  const close = () => setOverlay(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    try {
      if (localStorage.getItem("routineos-sidebar") === "compact") {
        const timer = setTimeout(() => setCompact(true), 0);
        return () => clearTimeout(timer);
      }
    } catch {
      /* Device storage is optional. */
    }
  }, []);
  useEffect(() => {
    if (!loading && !user && !isPublic) router.replace("/login");
  }, [loading, user, isPublic, router]);
  useEffect(() => {
    if (!user || isPublic) return;
    const controller = new AbortController();
    const themeRequest = user.theme !== undefined
      ? Promise.resolve(user.theme)
      : fetch("/api/settings", { signal: controller.signal }).then(async response=>{
          if (!response.ok) throw Error();
          return (await response.json()).settings?.theme as string;
        });
    themeRequest.then(saved=>saved==="light" || saved==="system" ? saved : "dark" as const)
      .then((value) => {
        if (controller.signal.aborted) return;
        applyTheme(value);
        setTheme(value);
        try {
          localStorage.setItem("routineos-appearance", value);
        } catch {}
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setWarning("Could not load your appearance preference.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setReadyOwner(user.id);
      });
    return () => controller.abort();
  }, [user, isPublic]);
  useEffect(() => {
    if (!isPublic && theme !== "system") return;
    const media = matchMedia("(prefers-color-scheme: light)");
    if (isPublic) {
      let guest = "system";
      try {
        guest = localStorage.getItem("routineos-guest") || guest;
      } catch {}
      document.documentElement.dataset.guest = guest;
    }
    const change = () => {
      const guest = document.documentElement.dataset.guest;
      applyTheme(
        isPublic && (guest === "light" || guest === "dark") ? guest : "system",
      );
    };
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [theme, isPublic]);
  useEffect(() => {
    if (!user || isPublic) return;
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]")) setOverlay("commands");
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [user, isPublic]);
  useEffect(() => {
    const visibility = () =>
      document.documentElement.toggleAttribute("data-paused", document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  async function changeTheme(value: Appearance, palette?: Palette) {
    if (saving) return;
    setSaving(true);
    setWarning("");
    try {
      const result = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: value }),
      });
      if (!result.ok) throw Error();
      if (palette) applyPalette(palette);
      applyTheme(value);
      setTheme(value);
      try {
        localStorage.setItem("routineos-appearance", value);
      } catch {}
    } catch {
      setWarning("Could not save appearance. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (isPublic) return children;
  if (!user || readyOwner !== user.id)
    return (
      <main aria-busy="true" className="page">
        <div className="skeleton" />
      </main>
    );
  const active = activeWorkspace(path);
  const current = destinations.find((item) => item.href === path);
  const commands: Command[] = [
    { label: "Log activity", icon: Plus, run: () => setOverlay("entry") },
    ...destinations.map((item) => ({
      label: actionLabel(item),
      icon: item.icon,
      keywords: [item.label, item.href, ...item.aliases].join(" "),
      run: () => router.push(item.href),
    })),
    ...themes.map(([value, label, icon]) => ({
      label: label + " theme",
      icon,
      run: () => void changeTheme(value),
    })),
  ];
  const navigation = <Navigation key={path} path={path} close={close} />;
  const prompt = ({
 "/analytics":"Show my study forecast",
 "/simulation":"Compare saved scenarios",
 "/goals":"Show my learning progress",
 "/journal":"Review my decisions",
 "/calendar":"Replay yesterday",
 "/planner":"Help me recover my plan",
 "/memory":"Show my approved memories",
 "/digital-twin":"Review my digital twin",
 "/experiments":"Review my experiments",
 "/weekly-analysis":"Weekly strategy review",
 "/monthly-review":"Monthly strategy review"
 } as Record<string,string>)[path]??current?.prompt;
  const copilot = prompt
    ? "/assistant?q=" + encodeURIComponent(prompt)
    : "/assistant";
  const toggleSidebar = () => {
    setCompact(!compact);
    try {
      localStorage.setItem("routineos-sidebar", compact ? "open" : "compact");
    } catch {}
  };
  return (
    <div
      data-workspace={path.slice(1)}
      className={"shell os-shell" + (compact ? " compact" : "")}
    >
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className="os-rail">
        <Link className="os-logo" href="/dashboard" aria-label="RoutineOS home">
          <Brand />
        </Link>
        {navigation}
      </aside>
      <div className="os-main">
        <header className="os-bar">
          <button
            className="os-icon os-desktop"
            onClick={toggleSidebar}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          >
            {compact ? (
              <PanelLeftOpen size={19} />
            ) : (
              <PanelLeftClose size={19} />
            )}
          </button>
          <button
            className="os-icon os-mobile"
            aria-label="Toggle navigation"
            aria-expanded={overlay === "menu"}
            onClick={() => setOverlay("menu")}
          >
            <Menu size={21} />
          </button>
          <div className="os-crumb">
            {active?.label ?? "Design system"}
            {active?.pages && current && (
              <>
                <ChevronRight size={14} />
                <span>{actionLabel(current)}</span>
              </>
            )}
          </div>
          <button
            className="os-search"
            onClick={() => setOverlay("commands")}
            aria-label="Open command palette"
          >
            <Search size={17} />
            <span>Search or jump to…</span>
            <kbd>⌘ / Ctrl K</kbd>
          </button>
          <button
            className="os-icon"
            aria-label="Log activity"
            title="Log activity"
            onClick={() => setOverlay("entry")}
          >
            <Plus size={21} />
          </button>
          <Link
            className="os-icon os-assist"
            href={copilot}
            aria-label="Ask AI Copilot"
            title="Ask AI Copilot"
          >
            <Sparkles size={19} />
          </Link>
          <button
            className="os-icon"
            aria-label="Switch appearance"
            title="Switch appearance"
            disabled={saving}
            onClick={() =>
              changeTheme(
                document.documentElement.dataset.theme === "light"
                  ? "dark"
                  : "light",
              )
            }
          >
            <Sun className="os-sun" size={19} />
            <Moon className="os-moon" size={18} />
          </button>
          <Dropdown
            label="Profile and preferences"
            trigger={
              <span className="os-avatar">
                {(user.name || user.email)[0].toUpperCase()}
              </span>
            }
          >
            {(dismiss) => (
              <>
                <strong>{user.name || user.email}</strong>
                <div className="os-kicker">Appearance</div>
                {themes.map(([value, label, Icon]) => (
                  <button
                    key={value}
                    aria-pressed={theme === value}
                    disabled={saving}
                    onClick={() => {
                      dismiss();
                      void changeTheme(value);
                    }}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
                <Link href="/settings" onClick={dismiss}>
                  <Settings2 size={16} />
                  Settings and Privacy
                </Link>
                <button
                  onClick={() => {
                    dismiss();
                    void logout();
                  }}
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </>
            )}
          </Dropdown>
        </header>
        <main id="content" tabIndex={-1} key={path}>
          {warning && (
            <p role="alert" className="notice">
              {warning}
            </p>
          )}
          {user.email.endsWith("@demo.routine.invalid") && (
            <p className="demo-hint">Local demo · Sample workspace</p>
          )}
          <Preferences.Provider value={{ theme, changeTheme, saving }}>
            {children}
          </Preferences.Provider>
        </main>
      </div>
      <nav className="bottomnav os-bottom" aria-label="Quick navigation">
        {destinations
          .filter((d) => d.mobile)
          .map((d) => (
            <Link
              key={d.href}
              href={d.href}
              aria-label={d.href === "/focus" ? "Focus timer" : d.mobile!}
              aria-current={path === d.href ? "page" : undefined}
            >
              <d.icon size={19} />
              {d.mobile}
            </Link>
          ))}
        <button onClick={() => setOverlay("menu")}>
          <Menu size={19} />
          More
        </button>
      </nav>
      {overlay === "menu" && (
        <Drawer title="Navigation" onClose={close}>
          <div className="os-drawer-head">
            <Brand />
            <button
              className="os-icon"
              aria-label="Close navigation"
              onClick={close}
            >
              <X size={20} />
            </button>
          </div>
          {navigation}
        </Drawer>
      )}
      {overlay === "commands" && (
        <CommandPalette commands={commands} close={close} />
      )}
      {overlay === "entry" && (
        <RoutineModal
          isOpen
          onClose={close}
          onSaved={() => window.dispatchEvent(new Event("routine_updated"))}
        />
      )}
      <Reminders userId={user.id} />
    </div>
  );
}
