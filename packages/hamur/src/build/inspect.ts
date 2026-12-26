import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { realPath } from "./paths.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { contentMemo } from "./memo.ts"
import { buildServer } from "./server.ts"
import { enableInspect } from "./transforms.ts"
import { inspectFinal, inspectKey } from "./transform-chain.ts"
import type { BuildTarget } from "./vfs.ts"
import type { ConfigFlags } from "../config/load.ts"

/** `file` through the transform chain of one production build into a temp folder; `undefined` when the build never loaded it. */
export async function inspectModule(
  rootDir: string,
  file: string,
  target: BuildTarget,
  flags: ConfigFlags = {},
): Promise<string | undefined> {
  const outputDir = await mkdtemp(join(tmpdir(), "hamur-inspect-"))
  try {
    const hamur = await createContext({ rootDir, overrides: { outputDir }, ...flags })
    const store = enableInspect(hamur)
    try {
      await hamur.hooks.callHook("build:before")
      const client = await buildClient(hamur)
      hamur.manifest = client.manifest
      if (target === "server") {
        await hamur.hooks.callHook("build:manifest", hamur.manifest, { metafile: client.output.metafile! })
        await buildServer(hamur)
      }
      const entry = store.get(inspectKey(target, realPath(resolve(hamur.options.rootDir, file))))
      return entry && inspectFinal(entry)
    } finally {
      await contentMemo(hamur).finish()
      await hamur.hooks.callHook("close")
    }
  } finally {
    await rm(outputDir, { recursive: true, force: true })
  }
}
