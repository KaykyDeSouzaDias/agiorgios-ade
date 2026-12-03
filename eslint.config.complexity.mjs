// Complexity gate: cognitive complexity per function. The limit lives in scripts/gates/policy.ts.
import sonarjs from "eslint-plugin-sonarjs";
import tseslint from "typescript-eslint";
import { policy } from "./scripts/gates/policy.ts";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "gate-results/**",
      ".jscpd-report/**",
      "src-tauri/**",
      "docs/design/**",
      "node_modules/**",
      "**/*.mjs",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser },
    plugins: { sonarjs },
    rules: { "sonarjs/cognitive-complexity": ["error", policy.complexity.maxCognitive] },
  },
);
