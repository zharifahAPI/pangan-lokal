import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/**", ".vercel/**"] },
  js.configs.recommended,
  {
    // file browser biasa (dimuat lewat <script>)
    files: ["**/*.js"],
    languageOptions: {
      sourceType: "script",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: { "no-unused-vars": "off" }, // fungsi/konstanta dibagikan antar file lewat <script>
  },
  {
    // file yang MEMAKAI variabel dari config.js dan saw.js
    files: ["app.js", "admin.js"],
    languageOptions: {
      globals: { SUPABASE_URL: "readonly", SUPABASE_ANON_KEY: "readonly", hitungSAW: "readonly" },
    },
  },
  {
    files: ["login.js"],
    languageOptions: { globals: { SUPABASE_URL: "readonly", SUPABASE_ANON_KEY: "readonly" } },
  },
];
