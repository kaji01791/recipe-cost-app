"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navigation() {
  const pathname = usePathname();

  if (pathname === "/login") {
    return null;
  }

  const isIngredients = pathname === "/";
  const isRecipes =
    pathname === "/recipes" ||
    pathname.startsWith("/recipes/");

  const isRecipeDetail =
    pathname.startsWith("/recipes/");

  return (
    <nav className="sticky top-0 z-50 bg-slate-800 p-4 text-white shadow-md">
      <div className="mx-auto max-w-7xl">

        <div className="mb-3 text-xl font-bold">
          Recipe Manager
        </div>

        <div className="flex flex-wrap gap-3">

          <Link
            href="/"
            className={`rounded-lg px-4 py-3 font-bold ${
              isIngredients
                ? "bg-blue-600 text-white"
                : "bg-slate-600 text-white hover:bg-slate-500"
            }`}
          >
            原材料管理
          </Link>

          <Link
            href="/recipes"
            className={`rounded-lg px-4 py-3 font-bold ${
              isRecipes
                ? "bg-blue-600 text-white"
                : "bg-slate-600 text-white hover:bg-slate-500"
            }`}
          >
            レシピ管理
          </Link>

          {isRecipeDetail && (
            <Link
              href="/recipes"
              className="rounded-lg bg-green-600 px-4 py-3 font-bold text-white hover:bg-green-700"
            >
              ← レシピ一覧に戻る
            </Link>
          )}

        </div>
      </div>
    </nav>
  );
}