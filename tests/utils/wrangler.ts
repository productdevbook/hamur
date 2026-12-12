import { join } from "node:path"
import type { ServedOutput } from "./app.ts"
import { freePort } from "./ports.ts"
import { stopProcess, track } from "./processes.ts"

/** The directory of an installed `wrangler`; CI installs one outside the repository. */
export const WRANGLER = process.env.HAMUR_TEST_WRANGLER

/** Runs the build in `root` with `wrangler dev`, or with `wrangler pages dev` for the presets of Cloudflare Pages. */
export async function serveWrangler(
  root: string,
  preset: string,
): Promise<Pick<ServedOutput, "origin" | "output" | "stop">> {
  if (!WRANGLER) throw new Error("HAMUR_TEST_WRANGLER is not set")
  const { bin } = await Bun.file(join(WRANGLER, "package.json")).json()
  const script = join(WRANGLER, typeof bin === "string" ? bin : bin.wrangler)
  const port = freePort()
  const command = preset.startsWith("cloudflare-pages")
    ? ["pages", "dev", ".output/public"]
    : ["dev", "--config", ".output/wrangler.json"]
  const child = track(
    Bun.spawn(["node", script, ...command, "--port", String(port), "--ip", "127.0.0.1", "--log-level", "warn"], {
      cwd: root,
      stdin: "ignore",
      detached: true,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
    }),
    true,
  )
  let log = ""
  for (const stream of [child.stdout, child.stderr])
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  const stop = () => stopProcess(child)
  const origin = `http://127.0.0.1:${port}`
  for (const deadline = Date.now() + 90_000; Date.now() < deadline; await Bun.sleep(250))
    if (
      await fetch(origin).then(
        () => true,
        () => false,
      )
    )
      return { origin, output: () => log, stop }
  await stop()
  throw new Error(`wrangler did not answer on ${origin}:\n${log}`)
}
