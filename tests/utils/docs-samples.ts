import { realpathSync } from "node:fs"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { linkPackages } from "./app.ts"
import { track } from "./processes.ts"

export const TESTING_SAMPLES = join(import.meta.dir, "../../apps/web/samples/testing")
export const TESTING_APPS = ["html", "react", "vue", "preact", "svelte", "solid"] as const

/** Copies one sample app of the testing guide into a temp dir like an installed app, runs its own `bun test` there and removes the copy. */
export async function runTestingSample(
  app: string,
  options: { browser: boolean; files?: string[] },
): Promise<{ code: number; output: string }> {
  const root = realpathSync(await mkdtemp(join(tmpdir(), `hamur-testing-sample-${app}-`)))
  try {
    await cp(join(TESTING_SAMPLES, app), root, { recursive: true })
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ name: `testing-sample-${app}`, private: true, type: "module" }),
    )
    await linkPackages(root)
    const env: Record<string, string | undefined> = { ...process.env }
    for (const name of ["HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET", "VITEST"]) delete env[name]
    if (!options.browser) {
      // Only the browser job runs the browser tests of the samples: without a Chrome on the path they skip.
      for (const name of ["BUN_CHROME_PATH", "CHROME_PATH"]) delete env[name]
      env.PATH = dirname(process.execPath)
    }
    const child = track(
      Bun.spawn([process.execPath, "test", ...(options.files ?? [])], {
        cwd: root,
        env,
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    return { code, output: `${stdout}\n${stderr}` }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
