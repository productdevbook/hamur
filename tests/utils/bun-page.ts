import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

/** A real path, since Bun's dev server names a module by it. */
export async function tempFiles(files: Record<string, string>): Promise<{ root: string; remove(): Promise<void> }> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-bun-upstream-")))
  for (const [name, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, name)), { recursive: true })
    await Bun.write(join(root, name), text)
  }
  return { root, remove: () => rm(root, { recursive: true, force: true }) }
}

/** The modules a message of Bun's hot update socket replaces, `undefined` when it holds no JavaScript. The unchanged ones it offers to a page that lacks them follow `}, {`. */
export function hotModules(message: string): string[] | undefined {
  const code = message.split('self[Symbol.for("bun:hmr")](')[1]
  const replaced = code?.split(/^\}, \{/m)[0]
  if (!replaced) return undefined
  return [...replaced.matchAll(/^ {2}"((?:[^"\\\n]|\\.)+)"(?=[:(])/gm)].map(([, id]) => id!)
}

export interface BunPage {
  root: string
  origin: string
  stop(): Promise<void>
}

const HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8" /><link rel="icon" href="data:," /></head>
  <body><script type="module" src="./entry.ts"></script></body>
</html>
`

/**
 * A page with the script `entry.ts` on Bun's own dev server, with nothing of Hamur. `plugin` is the module of a plugin for
 * `[serve.static]`, `development` goes into the option of that name.
 */
export async function bunPage(
  files: Record<string, string>,
  { plugin, development = {} }: { plugin?: string; development?: Record<string, unknown> } = {},
): Promise<BunPage> {
  const { root, remove } = await tempFiles({
    "index.html": HTML,
    "package.json": '{ "private": true, "type": "module" }\n',
    "server.ts": `import page from "./index.html"
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: ${JSON.stringify({ hmr: true, console: false, ...development })},
  routes: { "/": page },
  fetch: () => new Response(null, { status: 404 }),
})
console.log("READY " + server.url)
`,
    ...(plugin ? { "bunfig.toml": '[serve.static]\nplugins = ["./plugin.ts"]\n', "plugin.ts": plugin } : {}),
    ...files,
  })
  const child = Bun.spawn([process.execPath, "server.ts"], {
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "inherit",
  })
  const stop = async () => {
    child.kill()
    await child.exited
    await remove()
  }
  let text = ""
  for await (const chunk of child.stdout) {
    text += new TextDecoder().decode(chunk)
    const url = /READY (\S+)\n/.exec(text)?.[1]
    if (url) return { root, origin: url.replace(/\/$/, ""), stop }
  }
  await stop()
  throw new Error(`Bun's own page did not start:\n${text}`)
}
