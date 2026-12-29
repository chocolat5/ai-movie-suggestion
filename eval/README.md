# eval

推薦の良し悪しを、同じ質問で測って比べるためのフォルダ。アプリ本体には入らない。

## 使い方

1. 評価セットを流す（30問で約3分）。`pnpm dev:api` を動かしておく必要はない

   ```bash
   pnpm eval:run
   ```

   最初の2問だけ試す時は `pnpm eval:run --limit 2`

2. 結果のファイルを自動でチェックする

   ```bash
   pnpm eval:check logs/eval/<日時>-runs.jsonl
   ```

3. `pnpm dev` を動かし、Run Viewer（http://localhost:5173/eval/）を開く
4. 上のリンクから結果のファイルを選び、[rules.md](rules.md) のルールで採点する

`pnpm eval:run` は、流すたびに Claude API の料金がかかる。プロンプト、モデル、`max_tokens` を変えた時だけ流す。
`pnpm eval:check` は TMDb に聞くだけなので、何度流してもよい。

## 自動チェックの見方

Claude が答えたタイトルと年を、カードに出た映画の TMDb のデータと比べる。
タイトルは原題と別名も、年は最初の上映（映画祭など）の年も「合う」とする。

| 表示                      | 意味                                                       |
| ------------------------- | ---------------------------------------------------------- |
| `Failed run`              | エラーで推薦が出なかった                                   |
| `Wrong number of movies`  | 4〜6本でない                                               |
| `Not found on TMDb`       | 検索で0件。実在しない映画のほか、つづり違いやドラマも入る  |
| `Different movie`         | タイトルも年も合わない（カードの取り違え）                 |
| `Look at it yourself`     | 片方だけ合う。コードでは決められないので、人が見て判断する |
| `Movie the user selected` | 入力した映画が混ざっている                                 |
| `Same movie twice`        | 同じ映画が2回出ている                                      |
| `Not checked`             | TMDb から取れなかった。もう一度流す                        |

## 結果の保存先

どれも Git の対象外。

| ファイル                       | 中身                                     |
| ------------------------------ | ---------------------------------------- |
| `logs/eval/<日時>-runs.jsonl`  | 評価セットを1回流した結果。1行が1問      |
| `logs/eval/<日時>-grades.json` | その採点。Run Viewer で採点するとできる  |
| `logs/runs.jsonl`              | アプリの画面から送った時の記録（別扱い） |

- 結果の `input.caseId` が、`cases.ts` の質問の `id`。結果の `id` は、送るたびに新しくなる
- エラーで推薦が出なかった質問も1行残る。理由は `error` に入る
- 1問だけのエラーなら、残りの質問も流す。3問続けてエラーになると、そこで止まる
- エラーが1つでもある結果は、質問の顔ぶれが変わるので比較に使わない。直してから、全部流し直す

## ファイル

| 目的           | ファイル                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| 評価セット     | `cases.ts`（質問）、`rules.md`（採点のルール）                                                        |
| 流す           | `runEval.ts`                                                                                          |
| 自動チェック   | `runCheck.ts`（流す）、`checkRun.ts`（ルール）、`../server/utils/compareMovie.ts`（同じ映画かの判定） |
| 画面           | `index.html`、`main.tsx`、`EvalApp.tsx`、`RunFileList.tsx`、`RunRows.tsx`、`passRate.ts`              |
| 画面とファイル | `api.ts`（画面から読み書きを頼む）、`apiPlugin.ts`（Vite の中で `logs/` のファイルを読み書き）        |
| 共通の型       | `types.ts`                                                                                            |

`runEval.ts`、`runCheck.ts`、`apiPlugin.ts` は Node で動き、ほかはブラウザで動く。
Node で動くファイルを足す時は、`tsconfig.node.json` の `include` と `tsconfig.app.json` の `exclude` の両方に書く。
