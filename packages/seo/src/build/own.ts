import { existsSync } from "node:fs"
import { join, relative } from "node:path"
import { slashPath, useLogger, type HamurContext } from "hamur/kit"

/** With `enabled` false the module's record is dropped without a word; otherwise the app's `public/<file>` or its own `GET` handler of `path` wins; the module then drops its record in `server:extend` and logs once. `served()` tells whether the module's route stands. `companions` are the module's other routes that stand and fall with it. */
export function yieldToApp(
  hamur: HamurContext,
  path: string,
  enabled: boolean,
  companions: string[] = [],
): { served(): boolean } {
  const log = useLogger("seo")
  const file = path.slice(1)
  const { rootDir, layers } = hamur.options
  const serverDirs = [hamur.options.serverDir, ...layers.map((layer) => layer.serverDir)]
  const publicDirs = [hamur.options.publicDir, ...layers.map((layer) => layer.publicDir)]
  const answers = (record: { path: string; method?: string }) =>
    record.path === path && (record.method === undefined || record.method === "GET")
  const ours = (record: { path: string; method?: string }) =>
    answers(record) || (companions.includes(record.path) && (record.method === undefined || record.method === "GET"))
  const said = new Set<string>()
  let served = true
  hamur.hooks.hook("server:extend", (records) => {
    const dir = publicDirs.find((publicDir) => existsSync(join(publicDir, file)))
    const own = records.find(
      (record) =>
        answers(record) &&
        serverDirs.some((serverDir) => slashPath(record.file).startsWith(`${slashPath(serverDir)}/`)),
    )
    const reason = dir
      ? `${slashPath(relative(rootDir, join(dir, file)))} exists; @hamur/seo serves no ${path}`
      : own
        ? `${slashPath(relative(rootDir, own.file))}#${own.fn.export} answers ${path}; @hamur/seo serves none`
        : undefined
    served = enabled && reason === undefined
    if (served) return
    if (reason !== undefined && enabled && !said.has(reason)) {
      said.add(reason)
      log.info(reason)
    }
    for (let index = records.length - 1; index >= 0; index--) {
      const record = records[index]!
      if (
        ours(record) &&
        !serverDirs.some((serverDir) => slashPath(record.file).startsWith(`${slashPath(serverDir)}/`))
      )
        records.splice(index, 1)
    }
  })
  return { served: () => served }
}
