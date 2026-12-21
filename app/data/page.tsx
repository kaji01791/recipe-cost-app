"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { supabase } from "../../lib/supabase";

const ingredientFields = ["name", "price", "amount_g", "energy", "protein", "fat", "carbs", "salt", "label_name", "additives", "allergens"];
const recipeFields = ["recipe_key", "name", "yield_count", "selling_price", "package_cost", "bag_cost", "silica_gel_cost", "oxygen_absorber_cost", "seal_cost", "box_cost"];
const itemFields = ["recipe_key", "ingredient_name", "amount_g"];
// Calculated figures are export-only; they are never written during import.
const recipeCostFields = ["material_cost", "total_package_cost", "total_cost", "cost_per_piece", "profit_per_piece", "cost_rate", "profit_rate"];
const recipeExportFields = ["recipe_key", "name", "yield_count", "material_cost", "total_package_cost", "total_cost", "cost_per_piece", "selling_price", "profit_per_piece", "cost_rate", "profit_rate", "bag_cost", "silica_gel_cost", "oxygen_absorber_cost", "seal_cost", "box_cost", "package_cost"];


type RawRow = Record<string, string>;
type Row = Record<string, unknown>;
type Kind = "ingredients" | "recipes" | "recipe_items";
type ExportData = Record<Kind, Row[]>;
const csvTitle: Record<Kind, string> = { ingredients: "原材料", recipes: "原価", recipe_items: "配合" };
function csvFilename(kind: Kind, template = false): string {
  const name = kind === "recipes" ? "cost" : kind;
  return `${name}${template ? "_template" : ""}.csv`;
}

type Snapshot = { owner: string; data: ExportData };
type Preview = { owner: string; kind: "ingredients" | "recipes"; rows: Row[]; items: Row[]; skipped?: number };

const fields: Record<Kind, string[]> = {
  ingredients: ingredientFields,
  recipes: recipeFields,
  recipe_items: itemFields,
};
// CSVの表示名だけを変更。Supabaseとの接続には元の英語の列名を使用。
const japaneseHeaders: Record<Kind, Record<string, string>> = {
  ingredients: {
    name: "原材料名",
    price: "仕入価格（円）",
    amount_g: "内容量（g）",
    energy: "エネルギー（kcal/100g）",
    protein: "たんぱく質（g/100g）",
    fat: "脂質（g/100g）",
    carbs: "炭水化物（g/100g）",
    salt: "食塩相当量（g/100g）",
    label_name: "表示用原材料名",
    additives: "添加物",
    allergens: "アレルゲン",
  },
  recipes: {
    recipe_key: "レシピキー",
    name: "レシピ名",
    yield_count: "製造個数",
    selling_price: "販売価格（円）",
    material_cost: "材料原価（円）",
    total_package_cost: "包材原価合計（円）",
    total_cost: "総原価（円）",
    cost_per_piece: "1個あたり原価（円）",
    profit_per_piece: "1個あたり粗利益（円）",
    cost_rate: "1個あたり原価率（%）",
    profit_rate: "1個あたり利益率（%）",
    package_cost: "包材原価（旧項目・円）",
    bag_cost: "袋原価（円）",
    silica_gel_cost: "シリカゲル原価（円）",
    oxygen_absorber_cost: "脱酸素剤原価（円）",
    seal_cost: "シール原価（円）",
    box_cost: "箱原価（円）",
  },
  recipe_items: {
    recipe_key: "レシピキー",
    ingredient_name: "原材料名",
    amount_g: "使用量（g）",
  },
};
function allowedFields(kind: Kind): string[] {
  return kind === "recipes" ? recipeExportFields : fields[kind];
}
function csvHeaders(kind: Kind, keys: string[] = fields[kind]): string[] {
  return keys.map((key) => japaneseHeaders[kind][key]);
}
function headerKey(kind: Kind, header: string): string {
  const normalized = header.trim().normalize("NFKC");
  return allowedFields(kind).find((key) =>
    key === normalized || japaneseHeaders[kind][key].normalize("NFKC") === normalized
  ) ?? normalized;
}
function validHeaders(kind: Kind, actual: string[]): boolean {
  return new Set(actual).size === actual.length &&
    fields[kind].every((key) => actual.includes(key)) &&
    actual.every((key) => allowedFields(kind).includes(key));
}
function errorLabel(key: string): string {
  if (key === "name") return "名称";
  if (key === "amount_g") return "内容量・使用量（g）";
  return japaneseHeaders.ingredients[key] ?? japaneseHeaders.recipes[key] ?? japaneseHeaders.recipe_items[key] ?? key;
}

const example: ExportData = {
  ingredients: [{ name: "練習用玄米粉", price: 500, amount_g: 1000, energy: 350, protein: 7, fat: 3, carbs: 75, salt: 0, label_name: "玄米粉", additives: [], allergens: [] }],
  recipes: [{ recipe_key: "R-1", name: "練習用クッキー", yield_count: 10, selling_price: 250, package_cost: 0, bag_cost: 5, silica_gel_cost: 1, oxygen_absorber_cost: 0, seal_cost: 2, box_cost: 0 }],
  recipe_items: [{ recipe_key: "R-1", ingredient_name: "練習用玄米粉", amount_g: 100 }],
};

// Protect text from spreadsheet formula evaluation. The extra apostrophe is
// reversible when an unmodified export is imported again in this app.
const formulaStart = /^(?:[\t\r\n]|\s*[=+\-@])/;
function safeText(value: string): string {
  return value.startsWith("'") || formulaStart.test(value) ? "'" + value : value;
}
function originalText(value: string): string {
  const rest = value.slice(1);
  return value.startsWith("'") && (rest.startsWith("'") || formulaStart.test(rest)) ? rest : value;
}
function csvCell(value: unknown): string | number {
  if (value == null) return "";
  if (Array.isArray(value)) {
    // 通常は1セルにカンマ区切りで表示。区切り文字を含む名称などは
    // 元の値を正確に復元できるように従来のJSON形式を維持する。
    if (value.every((item) => typeof item === "string" && item !== "" &&
      item === item.trim() && !/[,，、\r\n]/.test(item) && !item.startsWith("["))) {
      return safeText(value.join(","));
    }
    return JSON.stringify(value);
  }
  if (typeof value === "number") return value;
  return safeText(String(value));
}
function downloadCsv(kind: Kind, rows: Row[], template = false) {
  const keys = kind === "recipes" && !template ? recipeExportFields : fields[kind];
  const csv = Papa.unparse({ fields: csvHeaders(kind, keys), data: rows.map((row) => keys.map((key) => csvCell(row[key]))) }, { newline: "\r\n" });
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = csvFilename(kind, template);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readCsv(file: File, kind: Kind): Promise<RawRow[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name}: 5MB以内のCSVを選択してください`);
  const text = (await file.text()).replace(/^\uFEFF/, "");
  if (text.includes("\uFFFD")) throw new Error(`${file.name}: ExcelでCSV UTF-8形式として保存してください`);
  const result = Papa.parse<RawRow>(text, { header: true, delimiter: ",", skipEmptyLines: "greedy", transformHeader: (s) => headerKey(kind, s) });
  if (result.errors.length) throw new Error(`${file.name}: CSV形式エラー（${result.errors[0].message}）`);
  const actual = result.meta.fields || [];
  if (!validHeaders(kind, actual)) {
    throw new Error(`${file.name}: 列名が一致しません。テンプレートを使用してください`);
  }
  if (result.data.length > 5000) throw new Error(`${file.name}: 5000件以内に分割してください`);
  return result.data;
}
function required(row: RawRow, key: string, line: number): string {
  const value = originalText(row[key] ?? "");
  if (!value.trim()) throw new Error(`${line}行目: ${errorLabel(key)} が空欄です`);
  return value;
}
function numberValue(row: RawRow, key: string, line: number, optional = false, positive = false): number | null {
  const value = (row[key] ?? "").trim();
  if (!value && optional) return null;
  const n = Number(value);
  if (!/^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?$/.test(value) || !Number.isFinite(n) || n < 0 || (positive && n <= 0)) {
    throw new Error(`${line}行目: ${errorLabel(key)} の数値が正しくありません`);
  }
  return n;
}
function listValue(row: RawRow, key: string, line: number): string[] {
  const value = originalText(row[key] ?? "").trim();
  if (!value) return [];

  // 以前のCSV（JSON配列）にも対応する。
  if (value.startsWith("[")) {
    try {
      const list: unknown = JSON.parse(value);
      if (Array.isArray(list) && list.every((item) => typeof item === "string")) return list;
    } catch { /* 不正な従来形式は誤登録せずエラーにする。 */ }
    throw new Error(`${line}行目: ${errorLabel(key)} の入力形式を確認してください`);
  }

  // Excelで普通に文字を入力した場合。半角・全角カンマ、読点、改行に対応。
  return value.split(/[,，、\r\n]+/).map((item) => item.trim()).filter(Boolean);
}
function parseIngredients(rows: RawRow[]): Row[] {
  const names = new Set<string>();
  return rows.map((row, index) => {
    const line = index + 2;
    const name = required(row, "name", line);
    if (names.has(name)) throw new Error(`${line}行目: 材料名が重複しています（${name}）`);
    names.add(name);
    return {
      name, price: numberValue(row, "price", line), amount_g: numberValue(row, "amount_g", line, false, true),
      energy: numberValue(row, "energy", line, true), protein: numberValue(row, "protein", line, true),
      fat: numberValue(row, "fat", line, true), carbs: numberValue(row, "carbs", line, true), salt: numberValue(row, "salt", line, true),
      label_name: originalText(row.label_name ?? "") || null,
      additives: listValue(row, "additives", line), allergens: listValue(row, "allergens", line),
    };
  });
}
function parseRecipes(rows: RawRow[]): Row[] {
  const names = new Set<string>();
  const keys = new Set<string>();
  return rows.map((row, index) => {
    const line = index + 2;
    const name = required(row, "name", line);
    const recipe_key = required(row, "recipe_key", line);
    if (names.has(name) || keys.has(recipe_key)) throw new Error(`${line}行目: レシピ名またはレシピキーが重複しています`);
    names.add(name);
    keys.add(recipe_key);
    const item: Row = { recipe_key, name, yield_count: numberValue(row, "yield_count", line, false, true) };
    for (const key of recipeFields.slice(3)) item[key] = numberValue(row, key, line, true);
    return item;
  });
}
function parseItems(rows: RawRow[], recipes: Row[]): Row[] {
  const keys = new Set(recipes.map((r) => r.recipe_key));
  return rows.map((row, index) => {
    const line = index + 2;
    const recipe_key = required(row, "recipe_key", line);
    if (!keys.has(recipe_key)) throw new Error(`${line}行目: 対応するレシピがありません（${recipe_key}）`);
    return { recipe_key, ingredient_name: required(row, "ingredient_name", line), amount_g: numberValue(row, "amount_g", line, false, true) };
  });
}

const blue = "rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const outline = "rounded-lg border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50";
const inputClass = "block w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900";

function PreviewTable({ kind, rows }: { kind: Kind; rows: Row[] }) {
  return <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
    <p className="px-3 py-2 text-sm text-slate-600">{rows.length}件（先頭10件を表示）</p>
    <table className="w-full whitespace-nowrap text-left text-sm text-slate-900">
      <thead className="bg-slate-100"><tr>{fields[kind].map((key) => <th key={key} className="px-3 py-2">{japaneseHeaders[kind][key]}</th>)}</tr></thead>
      <tbody>{rows.slice(0, 10).map((row, i) => <tr key={i} className="border-t border-slate-200">{fields[kind].map((key) => <td key={key} className="px-3 py-2">{Array.isArray(row[key]) ? (row[key] as unknown[]).join("、") : String(row[key] ?? "")}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export default function CsvDataPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [ingredientFile, setIngredientFile] = useState<File | null>(null);
  const [recipeFile, setRecipeFile] = useState<File | null>(null);
  const [itemFile, setItemFile] = useState<File | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      setUserId(id);
      setAuthChecked(true);
      setSnapshot((previous) => previous?.owner === id ? previous : null);
      setPreview((previous) => previous?.owner === id ? previous : null);
      if (!id) router.replace("/login");
    });
    return () => subscription.unsubscribe();
  }, [router]);

  async function run(action: (owner: string) => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage(""); setIsError(false);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user || data.user.id !== userId) throw new Error("ログイン状態を確認してください");
      await action(data.user.id);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "処理中にエラーが発生しました");
    } finally { setBusy(false); }
  }

  async function refreshExport() {
    await run(async (owner) => {
      setSnapshot(null);
      const { data, error } = await supabase.rpc("recipe_csv_export_v1");
      if (error) throw new Error(error.message);
      const result = data as ExportData;
      if (!result || !Array.isArray(result.ingredients) || !Array.isArray(result.recipes) || !Array.isArray(result.recipe_items)) throw new Error("CSVデータを取得できませんでした");
      if (result.recipes.some((row) => recipeCostFields.some((key) => !Object.prototype.hasOwnProperty.call(row, key)))) {
        throw new Error("原価計算用のSQLがまだ適用されていません。Supabaseで更新SQLを実行してください。");
      }
      setSnapshot({ owner, data: result });
      setMessage("データを取得しました。必要なCSVをダウンロードしてください。");
    });
  }
  async function checkIngredients() {
    setPreview(null);
    await run(async (owner) => {
      if (!ingredientFile) throw new Error("原材料CSVを選択してください");
      const allRows = parseIngredients(await readCsv(ingredientFile, "ingredients"));
      if (!allRows.length) throw new Error("登録する原材料がありません");

      // ログイン中のユーザーについてのみ、原材料名を取得する。
      // RLSをそのまま使用し、同名の登録済みデータは上書きしない。
      const existingNames = new Set<string>();
      let offset = 0;
      for (;;) {
        const { data, error, count } = await supabase
          .from("ingredients")
          .select("id,name", { count: "exact" })
          .eq("user_id", owner)
          .order("id", { ascending: true })
          .range(offset, offset + 499);
        if (error) throw new Error("原材料の重複確認エラー: " + error.message);
        if (!data?.length) break;
        for (const item of data) existingNames.add(item.name);
        offset += data.length;
        if (count !== null ? offset >= count : data.length < 500) break;
      }

      // エクスポート済みCSVに新しい行を追加した場合、既存行は除外する。
      const rows = allRows.filter((row) => !existingNames.has(String(row.name)));
      const skipped = allRows.length - rows.length;
      if (!rows.length) {
        setMessage(`新規原材料はありません。登録済み${skipped}件をスキップしました。既存データは変更していません。`);
        return;
      }
      setPreview({ owner, kind: "ingredients", rows, items: [], skipped });
      setMessage(`CSVを確認しました。新規${rows.length}件・登録済み${skipped}件（スキップ）。下の登録前の確認から追加登録できます。`);
    });
  }
  async function checkRecipes() {
    setPreview(null);
    await run(async (owner) => {
      if (!recipeFile || !itemFile) throw new Error("原価CSVと配合CSVの両方を選択してください");
      const rows = parseRecipes(await readCsv(recipeFile, "recipes"));
      if (!rows.length) throw new Error("登録するレシピがありません");
      const items = parseItems(await readCsv(itemFile, "recipe_items"), rows);
      setPreview({ owner, kind: "recipes", rows, items });
      setMessage("CSVの形式を確認しました。材料名の照合と重複確認は登録時に行います。");
    });
  }
  async function importPreview() {
    if (!preview || preview.owner !== userId) return;
    const current = preview;
    const confirmMessage = current.kind === "ingredients"
      ? `新規原材料${current.rows.length}件を追加登録しますか？登録済み${current.skipped ?? 0}件は上書きせずスキップします。`
      : `${current.rows.length}件を追加登録しますか？既存のデータは上書きしません。`;
    if (!window.confirm(confirmMessage)) return;
    await run(async (owner) => {
      if (current.owner !== owner) throw new Error("アカウントが変更されました。CSVを再確認してください");
      const result = current.kind === "ingredients"
        ? await supabase.rpc("recipe_csv_import_ingredients_v1", { p_rows: current.rows })
        : await supabase.rpc("recipe_csv_import_recipes_v1", { p_recipes: current.rows, p_items: current.items });
      if (result.error) throw new Error(result.error.message);
      setPreview(null); setSnapshot(null);
      setMessage(current.kind === "ingredients"
        ? `${result.data}件を追加登録しました。登録済み${current.skipped ?? 0}件はスキップしました。既存データは変更していません。エクスポートには最新データを再取得してください。`
        : `${result.data}件を追加登録しました。エクスポートには最新データを再取得してください。`);
    });
  }

  if (!authChecked || !userId) return <main className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-700">ログイン確認中...</main>;

  return <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 md:p-8">
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">CSVデータ管理</h1>
        <Link href="/home" className={outline}>ホームへ戻る</Link>
      </div>
      <p className="text-sm leading-relaxed text-slate-600">原材料・原価・配合をCSVで保存、または追加登録できます。Excelでは「CSV UTF-8（コンマ区切り）」で保存してください。既存データは上書きしません。</p>
      {message && <p role="status" className={`whitespace-pre-wrap rounded-lg border p-4 text-sm ${isError ? "border-red-300 bg-red-50 text-red-800" : "border-green-300 bg-green-50 text-green-800"}`}>{message}</p>}
      <section className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">エクスポート・バックアップ</h2>
        <p className="text-sm text-slate-600">同じ時点の3ファイルを取得できます。原価CSVには原価・粗利益・原価率が含まれます。計算結果は保存時点の数値です。</p>
        <button disabled={busy} onClick={refreshExport} className={blue}>{busy ? "処理中..." : "最新データを取得"}</button>
        {snapshot?.owner === userId && <div className="grid gap-2 md:grid-cols-3">{(Object.keys(fields) as Kind[]).map((kind) => <button key={kind} disabled={busy} className={outline} onClick={() => downloadCsv(kind, snapshot.data[kind])}>{csvTitle[kind]}<br/><span className="text-sm font-normal">{csvFilename(kind)}</span><br/><span className="text-xs text-slate-500">{snapshot.data[kind].length}件</span></button>)}</div>}
      </section>
      <section className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">原材料のインポート</h2>
        <p className="text-sm leading-relaxed text-slate-600">添加物・アレルゲンはセルにそのまま入力できます。複数の場合はカンマまたは読点で区切ってください（例：大豆,ピスタチオ）。該当なしは空欄にします。</p>
        <p className="text-sm text-slate-600">エクスポートしたCSVへの追記に対応しています。同名の登録済み原材料は、内容が変更されていても上書きせずスキップします。既存データの変更は原材料管理から行ってください。</p>
        <button disabled={busy} className={outline} onClick={() => downloadCsv("ingredients", example.ingredients, true)}>原材料テンプレート</button>
        <label className="block space-y-2 text-sm font-semibold">原材料（ingredients.csv）<input type="file" accept=".csv,text/csv" disabled={busy} className={inputClass} onChange={(e) => { setIngredientFile(e.target.files?.[0] ?? null); setPreview(null); }} /></label>
        <button disabled={busy || !ingredientFile} onClick={checkIngredients} className={blue}>原材料CSVの内容を確認</button>
      </section>
      <section className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">原価・配合のインポート</h2>
        <p className="text-sm text-slate-600">原材料を先に登録してください。原価（cost.csv）と配合（recipe_items.csv）の2ファイルを選択します。原価CSVにはレシピ名や製造個数などの登録情報も含まれます。「レシピキー」同士を対応させ、「原材料名」を登録済みの材料名に完全一致させてください。以前の recipes.csv も読み込めます。計算結果の列はインポート時に無視され、登録済み原材料の価格から再計算されます。</p>
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className={outline} onClick={() => downloadCsv("recipes", example.recipes, true)}>原価テンプレート</button>
          <button disabled={busy} className={outline} onClick={() => downloadCsv("recipe_items", example.recipe_items, true)}>配合テンプレート</button>
        </div>
        <label className="block space-y-2 text-sm font-semibold">原価（cost.csv）<input type="file" accept=".csv,text/csv" disabled={busy} className={inputClass} onChange={(e) => { setRecipeFile(e.target.files?.[0] ?? null); setPreview(null); }} /></label>
        <label className="block space-y-2 text-sm font-semibold">配合（recipe_items.csv）<input type="file" accept=".csv,text/csv" disabled={busy} className={inputClass} onChange={(e) => { setItemFile(e.target.files?.[0] ?? null); setPreview(null); }} /></label>
        <button disabled={busy || !recipeFile || !itemFile} onClick={checkRecipes} className={blue}>原価・配合CSVの内容を確認</button>
      </section>
      {preview?.owner === userId && <section className="space-y-4 rounded-xl border-2 border-blue-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">登録前の確認</h2>
        <p className="text-sm">{preview.kind === "ingredients"
          ? `新規${preview.rows.length}件を追加します。登録済み${preview.skipped ?? 0}件は上書きせずスキップします。確認後に同名材料が登録された場合など、エラー時は全件中断します。`
          : "追加登録する内容です。同名データ・未登録材料などがある場合は全件中断します。"}</p>
        <h3 className="font-semibold">{csvTitle[preview.kind]}</h3><PreviewTable kind={preview.kind} rows={preview.rows}/>
        {preview.kind === "recipes" && <><h3 className="font-semibold">配合</h3><PreviewTable kind="recipe_items" rows={preview.items}/></>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} onClick={importPreview} className={blue}>{busy ? "処理中..." : `${preview.rows.length}件を追加登録`}</button>
          <button disabled={busy} onClick={() => setPreview(null)} className={outline}>キャンセル</button>
        </div>
      </section>}
    </div>
  </main>;
}
