export const FAKE_GITHUB_TOKEN = "ghp_fake_token"
export const FAKE_GITHUB_VERSION = "2022-11-28"

interface Entry {
  bytes: Uint8Array
  mode: string
  type: string
  sha: string
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } })
const problem = (status: number, message: string) =>
  json({ message, documentation_url: "https://docs.github.com/rest" }, status)
const hex = (bytes: Uint8Array) => new Bun.CryptoHasher("sha1").update(bytes).digest("hex")

/**
 * The GitHub REST API as the `github` storage driver meets it, on one `Bun.serve`: `GET /repos/{o}/{r}/git/trees/{branch}[:{dir}]?recursive=1`
 * (paths relative to `dir`) and `GET /repos/{o}/{r}/git/blobs/{sha}`. Like GitHub it refuses a request without a `User-Agent` (403), checks
 * `Accept` (`application/vnd.github+json` for a tree, `application/vnd.github.raw+json` for a blob) and `X-GitHub-Api-Version`, and, when
 * `token` is set, answers a request without `Authorization: Bearer <token>` with 404 (a private repository) or 401 (a wrong token).
 * `truncate` sets `truncated: true` on every tree. `fail(n, response)` answers the next `n` requests with that response, before any check.
 * `repos` maps `owner/name@branch` to its entries by path; a repository, branch or directory that is not there is a 404. A blob stays
 * readable by its sha after the branch has moved on, as in git.
 */
export function fakeGithub(options: { token?: string; truncate?: boolean } = {}) {
  const repos = new Map<string, Map<string, Entry>>()
  const blobs = new Map<string, Uint8Array>()
  const counts = { trees: 0, blobs: 0 }
  const requests: Array<{ path: string; headers: Record<string, string> }> = []
  const failing: Response[] = []
  const encoder = new TextEncoder()
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch(request) {
      const url = new URL(request.url)
      requests.push({ path: `${url.pathname}${url.search}`, headers: Object.fromEntries(request.headers) })
      const injected = failing.shift()
      if (injected) return injected
      if (!request.headers.get("user-agent"))
        return problem(
          403,
          "Request forbidden by administrative rules. Please make sure your request has a User-Agent header.",
        )
      if (request.headers.get("x-github-api-version") !== FAKE_GITHUB_VERSION)
        return problem(400, "Unsupported X-GitHub-Api-Version")
      const match = /^\/repos\/([^/]+)\/([^/]+)\/git\/(trees|blobs)\/(.*)$/.exec(url.pathname)
      if (!match) return problem(404, "Not Found")
      const [, owner, name, kind, rest] = match
      const wanted = kind === "trees" ? "application/vnd.github+json" : "application/vnd.github.raw+json"
      if (request.headers.get("accept") !== wanted)
        return problem(415, `Unsupported Accept ${request.headers.get("accept")}`)
      if (options.token) {
        const sent = request.headers.get("authorization")
        if (sent === null) return problem(404, "Not Found")
        if (sent !== `Bearer ${options.token}`) return problem(401, "Bad credentials")
      }
      const decoded = decodeURIComponent(rest!)
      if (kind === "blobs") {
        counts.blobs++
        const bytes = blobs.get(decoded)
        return bytes
          ? new Response(bytes.slice(), { headers: { "content-type": "application/octet-stream" } })
          : problem(404, "Not Found")
      }
      counts.trees++
      const [branch, dir = ""] = decoded.split(":")
      const files = repos.get(`${owner}/${name}@${branch}`)
      if (!files) return problem(404, "Not Found")
      if (url.searchParams.get("recursive") !== "1") return problem(422, "the fake serves recursive trees only")
      const root = dir ? `${dir}/` : ""
      const tree: Array<{ path: string; mode: string; type: string; sha: string; size?: number }> = []
      const folders = new Set<string>()
      for (const [full, entry] of files) {
        if (!full.startsWith(root)) continue
        const path = full.slice(root.length)
        const parts = path.split("/")
        for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join("/"))
        tree.push({
          path,
          mode: entry.mode,
          type: entry.type,
          sha: entry.sha,
          ...(entry.type === "blob" ? { size: entry.bytes.length } : {}),
        })
      }
      if (dir && !tree.length) return problem(404, "Not Found")
      for (const path of folders) tree.push({ path, mode: "040000", type: "tree", sha: "1".repeat(40) })
      return json({ sha: "2".repeat(40), url: url.toString(), truncated: options.truncate === true, tree })
    },
  })
  const put = (repo: string, branch: string, path: string, bytes: Uint8Array, mode: string, type: string) => {
    const key = `${repo}@${branch}`
    if (!repos.has(key)) repos.set(key, new Map())
    const sha = type === "commit" ? "3".repeat(40) : hex(bytes)
    if (type === "blob") blobs.set(sha, bytes)
    repos.get(key)!.set(path, { bytes, mode, type, sha })
  }
  return {
    url: `http://127.0.0.1:${server.port}`,
    counts,
    requests,
    set(repo: string, branch: string, path: string, content: string | Uint8Array) {
      put(repo, branch, path, typeof content === "string" ? encoder.encode(content) : content, "100644", "blob")
    },
    symlink(repo: string, branch: string, path: string, target: string) {
      put(repo, branch, path, encoder.encode(target), "120000", "blob")
    },
    submodule(repo: string, branch: string, path: string) {
      put(repo, branch, path, new Uint8Array(), "160000", "commit")
    },
    remove(repo: string, branch: string, path: string) {
      repos.get(`${repo}@${branch}`)?.delete(path)
    },
    clear() {
      repos.clear()
      blobs.clear()
      counts.trees = 0
      counts.blobs = 0
      requests.length = 0
    },
    fail(times: number, response: () => Response) {
      for (let i = 0; i < times; i++) failing.push(response())
    },
    stop() {
      server.stop(true)
    },
  }
}
