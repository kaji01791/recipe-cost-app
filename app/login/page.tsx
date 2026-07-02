"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);

  const signIn = async () => {
    if (!email || !password) {
      alert("メールアドレスとパスワードを入力してください");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      alert("ログインエラー: " + error.message);
      return;
    }

    router.push("/");
  };

  const signUp = async () => {
    if (!email || !password) {
      alert("メールアドレスとパスワードを入力してください");
      return;
    }

    if (password.length < 6) {
      alert("パスワードは6文字以上で入力してください");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      alert("新規登録エラー: " + error.message);
      return;
    }

    alert(
      "新規登録しました。メール確認が必要な設定の場合は、届いたメールを確認してください。"
    );

    router.push("/");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-8">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow">
        <h1 className="mb-6 text-3xl font-bold text-gray-900">
          ログイン
        </h1>

        <div className="grid gap-4">
          <label className="grid gap-1">
            <span className="font-bold">メールアドレス</span>
            <input
              className="rounded border p-3"
              type="email"
              placeholder="example@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="grid gap-1">
            <span className="font-bold">パスワード</span>
            <input
              className="rounded border p-3"
              type="password"
              placeholder="6文字以上"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </div>

        <div className="mt-6 grid gap-3">
          <button
            onClick={signIn}
            disabled={loading}
            className="rounded bg-blue-600 px-6 py-3 font-bold text-white disabled:opacity-50"
          >
            {loading ? "処理中..." : "ログイン"}
          </button>

          <button
            onClick={signUp}
            disabled={loading}
            className="rounded bg-black px-6 py-3 font-bold text-white disabled:opacity-50"
          >
            新規登録
          </button>
        </div>

        <p className="mt-4 text-sm text-gray-500">
          初めて使う場合は、メールアドレスとパスワードを入力して「新規登録」を押してください。
        </p>
      </div>
    </main>
  );
}