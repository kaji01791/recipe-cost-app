"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const signIn = async () => {
    if (!email.trim() || !password) {
      setMessage("メールアドレスとパスワードを入力してください");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setMessage("ログインエラー：" + error.message);
        return;
      }

      router.replace("/home");

    } catch {
      setMessage("通信エラーが発生しました");

    } finally {
      setLoading(false);
    }
  };

  const signUp = async () => {
    if (!email.trim() || !password) {
      setMessage("メールアドレスとパスワードを入力してください");
      return;
    }

    if (password.length < 6) {
      setMessage("パスワードは6文字以上で入力してください");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) {
        setMessage("新規登録エラー：" + error.message);
        return;
      }

      if (data.session) {
        router.replace("/home");
      } else {
        setMessage(
          "登録したメールアドレスをご確認ください。メール認証後にログインしてください。"
        );
      }

    } catch {
      setMessage("通信エラーが発生しました");

    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4 text-gray-900">

      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg md:p-8">

        <div className="mb-8 text-center">

          <h1 className="text-3xl font-bold text-slate-800">
            Recipe Manager
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            レシピ・原価・栄養成分管理
          </p>

        </div>

        <h2 className="mb-5 text-xl font-bold">
          ログイン
        </h2>

        <div className="grid gap-5">

          <label className="grid gap-2">
            <span className="font-bold">
              メールアドレス
            </span>

            <input
              className="w-full rounded-lg border border-gray-300 p-3"
              type="email"
              autoComplete="email"
              placeholder="example@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="grid gap-2">
            <span className="font-bold">
              パスワード
            </span>

            <input
              className="w-full rounded-lg border border-gray-300 p-3"
              type="password"
              autoComplete="current-password"
              placeholder="パスワード"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

        </div>

        {message && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-700"
          >
            {message}
          </p>
        )}

        <div className="mt-6 grid gap-3">

          <button
            onClick={signIn}
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-6 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "処理中..." : "ログイン"}
          </button>

          <button
            onClick={signUp}
            disabled={loading}
            className="w-full rounded-lg border border-blue-600 px-6 py-3 font-bold text-blue-600 disabled:opacity-50"
          >
            新規登録
          </button>

        </div>

        <p className="mt-6 text-center text-sm text-gray-500">
          初めてご利用の方は新規登録してください。
        </p>

      </div>
    </main>
  );
}