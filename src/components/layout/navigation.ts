import routes from "./routes.json";
import {
  Activity,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CalendarRange,
  ChartNoAxesCombined,
  FlaskConical,
  GitBranch,
  LayoutGrid,
  Network,
  NotebookPen,
  Repeat,
  Settings2,
  Sparkles,
  Target,
  Timer,
  CalendarCheck,
  type LucideIcon,
} from "lucide-react";

type Destination = {
  label: string;
  icon: LucideIcon;
  permission: "authenticated";
  mobile: string | null;
  aliases: string[];
  prompt?: string;
} & ({ status: "planned"; href: null } | { status: "available"; href: string });
export type Workspace = Destination & { pages?: Destination[] };
function page(
  label: string,
  icon: LucideIcon,
  href: keyof typeof routes,
  mobile: string | null = null,
  prompt?: string,
): Destination {
  return {
    label,
    icon,
    href,
    aliases: routes[href],
    mobile,
    prompt,
    status: "available",
    permission: "authenticated",
  };
}
export const sections: { name: string; links: Workspace[] }[] = [
  {
    name: "Workspace",
    links: [
      page(
        "Command Center",
        LayoutGrid,
        "/dashboard",
        "Today",
        "How productive was I this week?",
      ),
      {
        ...page(
          "My Day",
          CalendarCheck,
          "/planner",
          "My Day",
          "What should I plan for tomorrow?",
        ),
        pages: [
          page("Daily log", NotebookPen, "/daily-log"),
          page(
            "Habits",
            Repeat,
            "/habits",
            null,
            "Which habits frequently remain incomplete?",
          ),
          page(
            "Focus timer",
            Timer,
            "/focus",
            "Focus",
            "Compare my study time with last week.",
          ),
        ],
      },
      page(
        "Goals and Growth",
        Target,
        "/goals",
        null,
        "How realistic are my weekly goals?",
      ),
      page(
        "Timeline",
        CalendarDays,
        "/calendar",
        null,
        "How much did I study last week?",
      ),
    ],
  },
  {
    name: "Personal intelligence",
    links: [
      page("Digital Twin", BrainCircuit, "/digital-twin"),
      page(
        "Intelligence Hub",
        ChartNoAxesCombined,
        "/analytics",
        null,
        "Compare my study time with last week.",
      ),
      page("Simulation Studio", GitBranch, "/simulation"),
      page("Experiment Lab", FlaskConical, "/experiments"),
      page("Memory and Knowledge", Network, "/memory"),
      page("AI Copilot", Sparkles, "/assistant", "Copilot"),
    ],
  },
  {
    name: "Management",
    links: [
      page("Journal", BookOpen, "/journal"),
      {
        ...page(
          "Reports",
          Activity,
          "/weekly-analysis",
          null,
          "How productive was I this week?",
        ),
        pages: [
          page(
            "Monthly review",
            CalendarRange,
            "/monthly-review",
            null,
            "How much did I study last month?",
          ),
        ],
      },
      page("Settings and Privacy", Settings2, "/settings"),
    ],
  },
];
export const workspaces = sections.flatMap((s) => s.links);
export const destinations = workspaces
  .flatMap((w) => [w, ...(w.pages ?? [])])
  .filter(
    (item): item is Workspace & { href: string } => item.status === "available",
  );
export function activeWorkspace(path: string) {
  return workspaces.find(
    (item) =>
      item.href === path || item.pages?.some((child) => child.href === path),
  );
}
export function actionLabel(item: Workspace) {
  if (item.href === "/planner") return "Planner";
  if (item.href === "/weekly-analysis") return "Weekly review";
  return item.label;
}
