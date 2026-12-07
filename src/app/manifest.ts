import type { MetadataRoute } from "next";

/** Supaya Kasfolio bisa "Add to Home Screen" di HP (PWA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kasfolio",
    short_name: "Kasfolio",
    description: "Semua kas, satu tempat.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#2563EB",
    lang: "id",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
