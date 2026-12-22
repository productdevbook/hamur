// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/tailwind
declare module "@hamur/tailwind" {
  const _default: import("hamur/kit").HamurModule<Record<string, never>, Record<string, never>>
  export { _default as default }
}

// @hamur/tailwind/diagnostics
declare module "@hamur/tailwind/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E7001: {
      readonly title: "A package Tailwind needs is not installed"
      readonly message: '@hamur/tailwind needs "{name}" installed in the app'
      readonly cause: "The app lists `@hamur/tailwind`, and `tailwindcss`, `@tailwindcss/node` or `@tailwindcss/oxide` does not resolve from its root."
      readonly fix: "Run `bun add tailwindcss @tailwindcss/node @tailwindcss/oxide`."
    }
    readonly HAMUR_E7002: {
      readonly title: "The installed tailwindcss is not version 4"
      readonly message: "@hamur/tailwind needs tailwindcss 4; found {version}"
      readonly cause: "The `tailwindcss` that resolves from the app's root is of another major than 4."
      readonly fix: "Run `bun add tailwindcss@4`."
    }
  }
}
