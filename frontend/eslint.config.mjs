import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-build/**",
    ".next-webpack/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "legacy-app/**",
    "src/views/**",
    "src/layouts/**",
    "src/hooks/**",
    "src/data/**",
    "src/components/RouteGuard/**",
  ]),
]);

export default eslintConfig;
