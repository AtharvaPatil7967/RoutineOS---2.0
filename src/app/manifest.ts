import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RoutineOS",
    short_name: "RoutineOS",
    description: "Your daily routine workspace",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#141720",
    theme_color: "#252e47",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
