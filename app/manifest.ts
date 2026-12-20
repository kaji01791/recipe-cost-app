import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Recipe Manager",
    short_name: "レシピ管理",
    description: "レシピ・原価計算・栄養成分管理アプリ",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#f3f4f6",
    theme_color: "#1e293b",
    lang: "ja",
    icons: [
      {
        src: "/pwa-icon?size=192",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/pwa-icon?size=512",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}