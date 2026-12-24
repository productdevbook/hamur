/**
 * The files the bundle leaves to the Vite dev server: Vitest rewrites a module mock in the file it
 * serves, and a bundle has `process.env` replaced before `vi.stubEnv` runs.
 */
export const needsDevServer = (code: string) =>
  /\bvi\s*\.(mock|doMock|unmock|hoisted|importActual|importMock|resetModules|stubEnv)\b|\bprocess\.env\b/.test(
    code,
  )

/** Files that also run after every other one, alone: they share the clipboard and the keyboard focus of the browser. */
export const ALONE = ['tests/ui/src/token-field/TokenField.test.tsx']
