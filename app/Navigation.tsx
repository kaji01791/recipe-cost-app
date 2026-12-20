"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navigation() {
  const pathname = usePathname();

  if (pathname === "/login") {
    return null;
  }

  const menus = [
    {
      label: "ホーム",
      shortLabel: "ホーム",
      href: "/home",
    },
    {
      label: "原材料管理",
      shortLabel: "原材料",
      href: "/",
    },
    {
      label: "レシピ管理",
      shortLabel: "レシピ",
      href: "/recipes",
    },
  ];

  const isActive = (href: string) => {
    if (href === "/recipes") {
      return (
        pathname === "/recipes" ||
        pathname.startsWith("/recipes/")
      );
    }

    return pathname === href;
  };

  return (
    <>

      {/* パソコン用メニュー */}

      <nav className="sticky top-0 z-50 hidden bg-slate-800 p-4 text-white shadow-md md:block">

        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-5">

          <Link
            href="/home"
            className="text-xl font-bold"
          >
            Recipe Manager
          </Link>

          <div className="flex gap-3">

            {menus.map((menu) => (
              <Link
                key={menu.href}
                href={menu.href}
                className={`rounded-lg px-4 py-3 font-bold ${
                  isActive(menu.href)
                    ? "bg-blue-600 text-white"
                    : "bg-slate-600 text-white hover:bg-slate-500"
                }`}
              >
                {menu.label}
              </Link>
            ))}

          </div>

        </div>

      </nav>

      {/* スマートフォン用タイトル */}

      <header className="bg-slate-800 px-4 py-4 text-white md:hidden">
        <Link
          href="/home"
          className="text-lg font-bold"
        >
          Recipe Manager
        </Link>
      </header>

      {/* スマートフォン用下部メニュー */}

      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t bg-white px-2 pt-2 text-gray-900 shadow-lg md:hidden"
        style={{
          paddingBottom:
            "max(0.5rem, env(safe-area-inset-bottom))",
        }}
      >

        <div className="grid grid-cols-3 gap-2">

          {menus.map((menu) => (
            <Link
              key={menu.href}
              href={menu.href}
              className={`rounded-lg px-2 py-4 text-center text-sm font-bold ${
                isActive(menu.href)
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {menu.shortLabel}
            </Link>
          ))}

        </div>

      </nav>

    </>
  );
}