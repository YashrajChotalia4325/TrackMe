import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TrackMe",
    short_name: "TrackMe",
    description: "Build yourself, one day at a time.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFFDF5",
    theme_color: "#FFFDF5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "My day", url: "/my-day", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Planner", url: "/planner", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
