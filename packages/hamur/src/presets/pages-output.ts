import { cp, lstat, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { finalizeStatic } from "./static.ts"

/** Written into the `public/` that `gitlabPages.publicDir` creates, so the next build knows Hamur wrote it. */
const MARKER = ".hamur-output"

/** The `static` output plus `.nojekyll`, which stops GitHub Pages from running Jekyll, which drops every path that starts with an underscore (`_hamur/`). */
export async function finalizeGithubPages(hamur: HamurContext): Promise<void> {
  await finalizeStatic(hamur)
  await Bun.write(join(hamur.options.outputDir, "public", ".nojekyll"), "")
  const repository = process.env.GITHUB_REPOSITORY?.split("/")[1]
  if (hamur.options.app.baseURL === "/" && repository)
    buildLogger("hamur").info(`app.baseURL is "/"; a project site is served under "/${repository}/"`)
}

/** The `static` output; `gitlabPages.publicDir` also copies it to `<rootDir>/public/`, which GitLab Pages publishes by default. */
export async function finalizeGitlabPages(hamur: HamurContext): Promise<void> {
  const { rootDir, publicDir, outputDir, gitlabPages } = hamur.options
  const target = join(rootDir, "public")
  if (gitlabPages.publicDir && resolve(publicDir) === resolve(target)) {
    throw new DiagnosticError(
      "HAMUR_E2144",
      diagnostic("HAMUR_E2144", {
        what: "the app's public/",
        advice: "set publicDir in hamur.config.ts to another folder",
      }),
    )
  }
  await finalizeStatic(hamur)
  if (!gitlabPages.publicDir) return
  if (
    await lstat(target).then(
      () => true,
      () => false,
    )
  ) {
    if (!(await Bun.file(join(target, MARKER)).exists()))
      throw new DiagnosticError(
        "HAMUR_E2144",
        diagnostic("HAMUR_E2144", {
          what: `${target}, which Hamur did not write`,
          advice: "move or remove it",
        }),
      )
    await rm(target, { recursive: true, force: true })
  }
  await cp(join(outputDir, "public"), target, { recursive: true })
  await Bun.write(join(target, MARKER), "")
}
