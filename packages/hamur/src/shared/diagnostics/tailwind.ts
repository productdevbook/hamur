import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E7001: {
    title: "A package Tailwind needs is not installed",
    messages: ['@hamur/tailwind needs "<name>" installed in the app'],
    cause:
      "The app lists `@hamur/tailwind`, and `tailwindcss`, `@tailwindcss/node` or `@tailwindcss/oxide` does not resolve from its root.",
    fix: "Run `bun add tailwindcss @tailwindcss/node @tailwindcss/oxide`.",
  },
  HAMUR_E7002: {
    title: "The installed tailwindcss is not version 4",
    messages: ["@hamur/tailwind needs tailwindcss 4; found <version>"],
    cause: "The `tailwindcss` that resolves from the app's root is of another major than 4.",
    fix: "Run `bun add tailwindcss@4`.",
  },
} as const satisfies Record<string, DiagnosticRow>
