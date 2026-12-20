"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function HomePage() {
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const checkLogin = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.replace("/login");
        return;
      }

      setUserEmail(user.email || "");
      setAuthChecked(true);
    };

    checkLogin();
  }, [router]);

  const logout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("ログアウトエラー：" + error.message);
      return;
    }

    router.replace("/login");
  };

  if (!authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100">
        <p className="text-gray-600">
          ログイン確認中...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 p-4 text-gray-900 md:p-8">

      <div className="mx-auto max-w-5xl">

        <h1 className="mb-2 text-3xl font-bold">
          ホーム
        </h1>

        <p className="mb-6 text-sm text-gray-600">
          レシピ・原価・栄養成分管理
        </p>

        <div className="grid gap-4 md:grid-cols-2">

          <Link
            href="/"
            className="rounded-xl bg-white p-6 shadow hover:bg-blue-50"
          >
            <h2 className="mb-2 text-xl font-bold text-blue-700">
              原材料管理
            </h2>

            <p className="text-sm text-gray-600">
              原材料価格・栄養成分・添加物・
              アレルゲンを管理します。
            </p>
          </Link>

          <Link
            href="/recipes"
            className="rounded-xl bg-white p-6 shadow hover:bg-blue-50"
          >
            <h2 className="mb-2 text-xl font-bold text-blue-700">
              レシピ管理
            </h2>

            <p className="text-sm text-gray-600">
              配合・原価計算・栄養成分・
              食品表示を管理します。
            </p>
          </Link>

        </div>

        <div className="mt-6 rounded-xl bg-white p-6 shadow">

          <h2 className="mb-3 text-xl font-bold">
            アカウント
          </h2>

          <p className="mb-4 break-all text-sm text-gray-600">
            ログイン中：{userEmail}
          </p>

          <button
            onClick={logout}
            className="rounded-lg bg-slate-700 px-4 py-3 font-bold text-white"
          >
            ログアウト
          </button>

        </div>

      </div>
    </main>
  );
}