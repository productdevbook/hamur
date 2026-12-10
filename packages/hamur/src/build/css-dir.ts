import type { ChainStep } from "./transform-chain.ts"

const DIR = /:dir\(\s*(ltr|rtl)\s*\)/gi
const HELD = /:dirx-(ltr|rtl)(?![\w-])/g

/** Bun's CSS bundler lowers `:dir()` to `:lang()` lists (https://github.com/oven-sh/bun/issues/40361), which ignore the `dir` attribute. */
export const protectCssDir = (css: string): string =>
  css.replace(DIR, (_, direction: string) => `:dirx-${direction.toLowerCase()}`)

export const restoreCssDir = (css: string): string => css.replace(HELD, (_, direction: string) => `:dir(${direction})`)

/** Writes each `:dir(ltr)` and `:dir(rtl)` as a pseudo-class Bun leaves alone; `restoreCssDir` writes them back after the build. */
export const cssDirStep: ChainStep = {
  name: "hamur:css-dir",
  files: /\.css$/,
  sees: (path) => /\.(?:css|s[ac]ss|less|styl)$/.test(path),
  code: /:dir\(/i,
  transform: (code, { loader, dev }) => (loader === "css" && !dev ? protectCssDir(code) : undefined),
}

/** Restores `:dir()` in the CSS files a build wrote. */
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
