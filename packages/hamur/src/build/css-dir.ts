import type { ChainStep } from "./transform-chain.ts"

/** The properties Bun's CSS bundler turns into `:lang()` rules for the browsers of `CSS_TARGET`, each measured (see css-dir.test.ts). */
const LOGICAL = String.raw`inset-inline(?:-start|-end)?|border-(?:start|end)-(?:start|end)-radius`
const PROPERTY = new RegExp(String.raw`(?<![\w-])(${LOGICAL})(?=\s*:)`, "gi")
const TRANSITION = /(?<![\w-])(transition(?:-property)?\s*:)([^;{}]*)/gi
const TRANSITIONED = /(?<![\w-])(inset-inline-(?:start|end))(?![\w-])/gi
const FONT = /(?<![\w-])(font(?:-family)?\s*:)([^;{}]*)/gi
/** A quoted `"system-ui"` is a family of that name, not the generic one, so strings are matched first and kept. */
const SYSTEM_UI = /"[^"]*"|'[^']*'|(?<![\w-])system-ui(?![\w-])/gi
const HELD = new RegExp(String.raw`-hamur-(${LOGICAL}|system-ui)(?![\w-])`, "g")

/**
 * For the browsers of `CSS_TARGET`, the targets Bun 1.4 had, Bun's CSS bundler lowers these logical properties and their names in `transition`
 * to `:lang()` lists, which follow the language and ignore the `dir` attribute, and adds eight named fonts after `system-ui`, which Firefox 78
 * lacks; for its own targets it does neither. Each is written as a name Bun does not know, and put back after the build.
 */
export const protectCssDir = (css: string): string =>
  css
    .replace(PROPERTY, (_, name: string) => `-hamur-${name.toLowerCase()}`)
    .replace(
      TRANSITION,
      (_, head: string, value: string) => head + value.replace(TRANSITIONED, (name) => `-hamur-${name.toLowerCase()}`),
    )
    .replace(
      FONT,
      (_, head: string, value: string) =>
        head + value.replace(SYSTEM_UI, (text) => (/^["']/.test(text) ? text : "-hamur-system-ui")),
    )

export const restoreCssDir = (css: string): string => css.replace(HELD, "$1")

/** Protects the logical properties and `system-ui` of each stylesheet; `restoreCssDir` writes them back after the build. */
export const cssDirStep: ChainStep = {
  name: "hamur:css-dir",
  files: /\.css$/,
  sees: (path) => /\.(?:css|s[ac]ss|less|styl)$/.test(path),
  code: /inset-inline|-radius|system-ui/i,
  transform: (code, { loader, dev }) => (loader === "css" && !dev ? protectCssDir(code) : undefined),
}

/** Restores the protected names in the CSS files a build wrote. */
export async function restoreCssDirFiles(outputs: readonly Bun.BuildArtifact[]): Promise<void> {
  await Promise.all(
    outputs
      .filter((artifact) => artifact.path.endsWith(".css"))
      .map(async ({ path }) => {
        const text = await Bun.file(path).text()
        const restored = restoreCssDir(text)
        if (restored !== text) await Bun.write(path, restored)
      }),
  )
}
