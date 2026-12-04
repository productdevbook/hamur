import { isPlainObject, merge } from "../shared/merge.ts"
import type { HamurConfig } from "./types.ts"
import { show } from "./validate.ts"

const KINDS = ["$development", "$production", "$test"] as const
const FIXED_KEYS = ["rootDir", "extends", "dev"] as const

export type EnvBlockKind = "development" | "production" | "test"

export function envBlockKind(dev: boolean): EnvBlockKind {
  return process.env.NODE_ENV === "test" ? "test" : dev ? "development" : "production"
}

function checkBlock(path: string, block: unknown, problems: string[]): block is Record<string, unknown> {
  if (!isPlainObject(block)) {
    problems.push(`${path} must be an object (got ${show(block)})`)
    return false
  }
  for (const key of FIXED_KEYS) {
    if (Object.hasOwn(block, key))
      problems.push(
        `${path}.${key} is not allowed: ${key === "extends" ? "layers load before blocks apply" : "it is fixed before a block applies"}`,
      )
  }
  for (const key of Object.keys(block)) {
    if (!key.startsWith("$")) continue
    if ((KINDS as readonly string[]).includes(key) || key === "$env")
      problems.push(`${path}.${key} is not allowed; a block cannot hold another block`)
    else
      problems.push(`${path}.${key} is not a config key; use $development, $production, $test or $env at the top level`)
  }
  if (path.startsWith("$env.") && Object.hasOwn(block, "outputDir"))
    problems.push(
      `${path}.outputDir is not allowed: hamur preview reads hamur.json from outputDir before it knows the mode; set outputDir at the top level or in $production`,
    )
  return true
}

/** `merge($env[mode], $<kind>, source-without-blocks)` for one config source; the blocks are removed. */
export function applyEnvBlocks(
  source: HamurConfig | undefined,
  kind: EnvBlockKind,
  mode: string,
  problems: string[],
  keys?: string[],
): HamurConfig | undefined {
  if (!source) return source
  const { $env, ...own } = source as HamurConfig & Record<string, unknown>
  const blocks: Record<string, unknown>[] = []
  for (const key of Object.keys(own)) {
    if (!key.startsWith("$")) continue
    if (!(KINDS as readonly string[]).includes(key))
      problems.push(`Unknown config key "${key}"; use $development, $production, $test or $env`)
    else if (checkBlock(key, own[key], problems) && key === `$${kind}`) blocks.push(own[key])
    if (isPlainObject(own[key])) keys?.push(...Object.keys(own[key]).filter((name) => !name.startsWith("$")))
    delete own[key]
  }
  if ($env !== undefined) {
    if (!isPlainObject($env)) problems.push(`$env must be an object of config objects (got ${show($env)})`)
    else {
      for (const [name, block] of Object.entries($env)) {
        if (!checkBlock(`$env.${name}`, block, problems)) continue
        keys?.push(...Object.keys(block).filter((entry) => !entry.startsWith("$")))
        if (name === mode) blocks.unshift(block)
      }
    }
  }
  return blocks.length ? merge<HamurConfig>(...blocks, own) : (own as HamurConfig)
}
