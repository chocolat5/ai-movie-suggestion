import js from "@eslint/js";
import importPlugin from "eslint-plugin-import";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import { globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  globalIgnores(["dist", "node_modules", ".github", ".wrangler"]),

  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat["recommended-latest"],
  reactRefresh.configs.vite,

  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.es6,
        ...globals.node,
      },
    },
    plugins: {
      react: react,
      import: importPlugin,
      "simple-import-sort": simpleImportSort,
    },
    rules: {
      semi: [2, "always"],
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react/react-in-jsx-scope": "off",
      "import/extensions": [
        "error",
        {
          ts: "never",
          tsx: "never",
          svg: "always",
        },
      ],
      "simple-import-sort/imports": [
        "error",
        {
          groups: [
            // React系
            ["^react$", "^react/"],
            // 外部ライブラリ
            ["^@?\\w"],
            // 内部パス（@/から始まる）
            ["^@/"],
            // 相対パス
            ["^\\."],
          ],
        },
      ],
      "simple-import-sort/exports": "error",
    },
  },
];
