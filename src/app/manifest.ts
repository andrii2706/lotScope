import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LotScope",
    short_name: "LotScope",
    description: "Оцінка лотів з аукціонів, ціна під ключ і робота з клієнтами",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f5f8",
    theme_color: "#0a0c0f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Новий аналіз", url: "/" },
      { name: "Клієнти", url: "/clients" },
      { name: "Звіти", url: "/history" },
    ],
  };
}
