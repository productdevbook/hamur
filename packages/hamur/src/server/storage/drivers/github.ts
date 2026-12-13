import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2200 } from "../../../shared/diagnostics/server/HAMUR_E2200.ts"
import { HAMUR_E2201 } from "../../../shared/diagnostics/server/HAMUR_E2201.ts"
import { HAMUR_E2211 } from "../../../shared/diagnostics/server/HAMUR_E2211.ts"
import { HAMUR_E2212 } from "../../../shared/diagnostics/server/HAMUR_E2212.ts"
import { inFlight } from "../../in-flight.ts"
import { namedDriver, readOnlyError, readsFiles, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"

export interface GithubDriverOptions {
  /** `owner/name`. */
  repo: string
  /** Branch, tag or commit whose tree is read (default `main`). */
  branch?: string
  /** Directory of the repository that is the root of the mount. */
  dir?: string
  /** A personal access token; without one the API allows 60 requests an hour per IP address. */
  token?: string
  /** Seconds the tree stays cached (default 600). */
  ttl?: number
}

/** Where the driver finds the API; the tests point it at a fake. */
export interface GithubSources {
  api?: string
}

interface TreeEntry {
  sha: string
  size: number
}

interface Tree {
  entries: Map<string, TreeEntry>
  fetchedAt: number
}

const API_VERSION = "2022-11-28"
const USER_AGENT = "hamur-storage-github"
const READ_ONLY = "github driver is read-only"
const SYMLINK = "120000"

/**
 * A read-only view of a repository's files over the GitHub REST API with `fetch`. The tree of `<branch>:<dir>` comes from one
 * `git/trees/<branch>:<dir>?recursive=1` call and is cached for `ttl` seconds; `getKeys`, `hasItem` and `getMeta` answer from it, and
 * `getItem` fetches the file by the blob sha of that tree with the raw media type, so a listing and its contents are always one commit.
 * A path `a/b/c.json` is the key `a:b:c.json`; a file whose name contains `:` or `\` or ends in `$`, a symlink and a submodule have no key.
 * Files are read as values as values. `getMeta` gives `size` only: the Trees API has no modification time.
 */
export function githubDriver(options: GithubDriverOptions, sources: GithubSources = {}): StorageDriver {
  if (!options || typeof options.repo !== "string" || !/^[\w.-]+\/[\w.-]+$/.test(options.repo))
    throw new DiagnosticError(HAMUR_E2200, { driver: "github", option: '"repo" as "owner/name"' })
  const { repo, branch = "main", token } = options
  const ttl = options.ttl ?? 600
  if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl < 0)
    throw new DiagnosticError(HAMUR_E2201, {
      driver: "github",
      option: '"ttl"',
      kind: "a number of seconds, 0 or more",
    })
  if (typeof branch !== "string" || !branch)
    throw new DiagnosticError(HAMUR_E2201, { driver: "github", option: '"branch"', kind: "a non-empty string" })
  const dir = (options.dir ?? "")
    .split(/[/\\]+/)
    .filter(Boolean)
    .join("/")
  const ref = dir ? `${branch}:${dir}` : branch
  const api = (sources.api ?? "https://api.github.com").replace(/\/+$/, "")

  const failure = async (response: Response, what: string): Promise<Error> => {
    const { status } = response
    const remaining = response.headers.get("x-ratelimit-remaining")
    const retryAfter = response.headers.get("retry-after")
    const hint = token ? "" : '; set "token" for a higher limit'
    if ((status === 403 || status === 429) && (remaining === "0" || retryAfter !== null || status === 429)) {
      await response.body?.cancel()
      const reset = Number(response.headers.get("x-ratelimit-reset"))
      const when =
        retryAfter !== null
          ? `: retry after ${retryAfter} s`
          : Number.isFinite(reset) && reset > 0 && remaining === "0"
            ? `: resets at ${new Date(reset * 1000).toISOString()}`
            : ""
      return new Error(`github rate limit exceeded${when}${hint}`)
    }
    if (status === 403 && /rate limit/i.test(await response.text().catch(() => "")))
      return new Error(`github rate limit exceeded${hint}`)
    if (!response.bodyUsed) await response.body?.cancel()
    if (status === 401) return new Error(`github rejected the token for "${repo}" (401 Unauthorized)`)
    return new Error(`github ${what} failed: ${status} ${response.statusText}`.trimEnd())
  }

  const get = (path: string, accept: string) =>
    fetch(`${api}${path}`, {
      headers: {
        accept,
        "x-github-api-version": API_VERSION,
        "user-agent": USER_AGENT,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    })

  async function loadTree(): Promise<Tree> {
    const response = await get(
      `/repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
      "application/vnd.github+json",
    )
    if (response.status === 404) {
      await response.body?.cancel()
      const where = dir
        ? `repository "${repo}", branch "${branch}" or directory "${dir}"`
        : `repository "${repo}" or branch "${branch}"`
      throw new DiagnosticError(HAMUR_E2211, { where, hint: token ? "" : ' (a private repository needs a "token")' })
    }
    if (!response.ok) throw await failure(response, `GET tree of ${repo}@${ref}`)
    const body = (await response.json()) as {
      truncated?: boolean
      tree?: Array<{ path: string; type: string; mode: string; sha: string; size?: number }>
    }
    if (body.truncated) {
      throw new DiagnosticError(HAMUR_E2212, { repo, ref, suffix: dir ? "" : " of the repository" })
    }
    const entries = new Map<string, TreeEntry>()
    for (const { path, type, mode, sha, size } of body.tree ?? []) {
      if (type !== "blob" || mode === SYMLINK || /[:\\]/.test(path) || path.endsWith("$")) continue
      entries.set(path.replaceAll("/", ":"), { sha, size: size ?? 0 })
    }
    return { entries, fetchedAt: Date.now() }
  }

  let tree: Tree | undefined
  const loading = inFlight<Tree>()
  async function entries(): Promise<Map<string, TreeEntry>> {
    if (tree && Date.now() - tree.fetchedAt < ttl * 1000) return tree.entries
    return (await loading("tree", async () => (tree = await loadTree()))).entries
  }

  const readOnly = async (): Promise<never> => {
    throw readOnlyError(READ_ONLY)
  }

  return readsFiles(
    namedDriver("github", {
      async getItem(key) {
        const entry = (await entries()).get(key)
        if (!entry) return undefined
        const response = await get(`/repos/${repo}/git/blobs/${entry.sha}`, "application/vnd.github.raw+json")
        if (response.status === 404) {
          await response.body?.cancel()
          return undefined
        }
        if (!response.ok) throw await failure(response, `GET blob of ${key.replaceAll(":", "/")}`)
        return new Uint8Array(await response.arrayBuffer())
      },
      async hasItem(key) {
        return (await entries()).has(key)
      },
      async getKeys(prefix) {
        return [...(await entries()).keys()].filter((key) => underPrefix(key, prefix)).sort()
      },
      async getMeta(key) {
        const entry = (await entries()).get(key)
        return entry && { size: entry.size }
      },
      setItem: readOnly,
      removeItem: readOnly,
      clear: readOnly,
    }),
  )
}

export default githubDriver
