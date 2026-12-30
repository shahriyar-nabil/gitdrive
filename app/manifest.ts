import type { MetadataRoute } from "next";

// Lets browsers install gitdrive as an app with its own window.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "gitdrive",
    short_name: "gitdrive",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
