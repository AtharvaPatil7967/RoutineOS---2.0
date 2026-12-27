import { Suspense } from "react";
import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import "./intelligence.css";
import "./workspaces.css";
import "./aurora.css";
import { AuthProvider } from "@/context/AuthContext";
import AppShell from "@/components/layout/AppShell";
export const metadata: Metadata = {
  title: "RoutineOS Aurora · Personal Intelligence System",
  description:
    "Study, move, rest and plan your day with personal routine insights.",
  icons: { icon: "/icon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="workspace-appearance" strategy="beforeInteractive">
          {`(() => {
            const publicPage = ["/", "/login", "/register"].includes(location.pathname);
            let theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
            try {
              const saved = localStorage.getItem(publicPage ? "routineos-guest" : "routineos-appearance");
              if (saved === "dark" || saved === "light") theme = saved;
              const palette = localStorage.getItem("routineos-palette");
              document.documentElement.dataset.palette = palette === "forest" || palette === "violet" ? palette : "midnight";
            } catch {}
            document.documentElement.dataset.theme = theme;
          })();`}
        </Script>
        <AuthProvider>
          <AppShell>
            <Suspense
              fallback={
                <p role="status" className="page">
                  Loading workspace…
                </p>
              }
            >
              {children}
            </Suspense>
          </AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
