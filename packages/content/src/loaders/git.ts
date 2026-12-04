import { mkdir, readdir, readFile, rename, rm, stat } from "node:fs/promises"
import { join } from "node:path"
import type { Logger } from "hamur/server"
import { ContentError } from "../error.ts"
import type { RemoteSourceOptions } from "../types.ts"

export const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024
export const MAX_UNPACKED_BYTES = 500 * 1024 * 1024

export interface Repository {
  host: "github" | "gitlab"
  /** `org/docs`, or `group/sub/docs` on GitLab. */
  path: string
}

export interface FetchRepositoryOptions {
  cacheDir: string
  logger?: Logger
  maxBytes?: number
  maxUnpackedBytes?: number
}

const HOSTS: Record<string, Repository["host"]> = { "github.com": "github", "gitlab.com": "gitlab" }

/** The URL as errors show it: without a user or password, so a token written into it is not echoed. */
function shownOf(repository: string): string {
  try {
    const url = new URL(repository)
    if (!url.username && !url.password) return repository
    url.username = ""
    url.password = ""
    return url.href
  } catch {
    return repository
  }
}

/** An `https:` URL of a github.com or gitlab.com repository. */
export function parseRepository(repository: string): Repository {
  let url: URL | undefined
  try {
    url = new URL(repository)
  } catch {}
  const host = url ? HOSTS[url.hostname] : undefined
  const path = (url?.pathname ?? "")
    .replace(/\/+$/, "")
    .replace(/\.git$/, "")
    .slice(1)
  const segments = path.split("/")
  const plain =
    url !== undefined &&
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    !url.port &&
    !url.search &&
    !url.hash
  const shaped =
    segments.every((segment) => segment !== "" && segment !== "." && segment !== "..") &&
    (host === "github" ? segments.length === 2 : segments.length >= 2)
  if (!plain || host === undefined || !shaped)
    throw new ContentError("HAMUR_E5361", `content: ${shownOf(repository)} is not a GitHub or GitLab repository URL`)
  return { host, path }
}

const refPath = (ref: string): string => ref.split("/").map(encodeURIComponent).join("/")

/** The tarball URL and its headers; the token only ever goes in a header. */
export function archiveRequest(
  repository: Repository,
  ref: { kind: "branch" | "tag"; name: string } | undefined,
  token: string | undefined,
): { url: string; headers: Record<string, string> } {
  if (repository.host === "gitlab") {
    const sha = ref ? `?sha=${encodeURIComponent(ref.name)}` : ""
    return {
      url: `https://gitlab.com/api/v4/projects/${encodeURIComponent(repository.path)}/repository/archive.tar.gz${sha}`,
      headers: token ? { "private-token": token } : {},
    }
  }
  if (token)
    return {
      url: `https://api.github.com/repos/${repository.path}/tarball${ref ? `/${refPath(ref.name)}` : ""}`,
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    }
  return {
    url: `https://codeload.github.com/${repository.path}/tar.gz/${ref ? `refs/${ref.kind === "branch" ? "heads" : "tags"}/${refPath(ref.name)}` : "HEAD"}`,
    headers: {},
  }
}

const unsafe = (name: string): boolean =>
  name.startsWith("/") || name.startsWith("\\") || /^[A-Za-z]:/.test(name) || name.split(/[\\/]/).includes("..")

/** The stream's bytes, or `undefined` once more than `max` have arrived. */
async function readCapped(
  stream: ReadableStream<Uint8Array> | null,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Uint8Array[] = []
  let size = 0
  if (stream) {
    const reader = stream.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > max) {
        await reader.cancel()
        return undefined
      }
      chunks.push(value)
    }
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

const random = (): string => crypto.randomUUID()

/**
 * Unpacks the archive into a version directory named by its SHA-256, below `base`, without the top folder GitHub and
 * GitLab put every file in, then points `base/current` at it. A version directory is never replaced, so a build reading
 * a copy keeps it while another process fetches.
 */
async function unpack(
  bytes: Uint8Array<ArrayBuffer>,
  base: string,
  shown: string,
  maxUnpacked: number,
): Promise<string> {
  let files: Map<string, File>
  let version: string
  try {
    const gzip = bytes[0] === 0x1f && bytes[1] === 0x8b
    const tar = gzip
      ? await readCapped(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")), maxUnpacked)
      : bytes.byteLength > maxUnpacked
        ? undefined
        : bytes
    if (!tar)
      throw new ContentError(
        "HAMUR_E5362",
        `content: cannot read the archive of ${shown} (larger than ${maxUnpacked} bytes unpacked)`,
      )
    files = await new Bun.Archive(tar).files()
    version = new Bun.CryptoHasher("sha256").update(tar).digest("hex")
  } catch (error) {
    if (error instanceof ContentError) throw error
    throw new ContentError(
      "HAMUR_E5363",
      `content: cannot read the archive of ${shown} (${error instanceof Error ? error.message : String(error)})`,
    )
  }
  let total = 0
  for (const [name, file] of files) {
    if (unsafe(name))
      throw new ContentError("HAMUR_E5364", `content: ${shown}: archive entry "${name}" leaves the repository`)
    total += file.size
  }
  if (total > maxUnpacked)
    throw new ContentError(
      "HAMUR_E5362",
      `content: cannot read the archive of ${shown} (larger than ${maxUnpacked} bytes unpacked)`,
    )
  const dir = join(base, version)
  if (!(await isDirectory(dir))) {
    const temp = join(base, `${version}.${random()}.tmp`)
    try {
      await mkdir(temp, { recursive: true })
      for (const [name, file] of files) {
        const slash = name.indexOf("/")
        if (slash < 0 || slash === name.length - 1) continue
        await Bun.write(join(temp, name.slice(slash + 1)), file)
      }
      await rename(temp, dir).catch((error: { code?: string }) => {
        if (error.code !== "ENOTEMPTY" && error.code !== "EEXIST") throw error
      })
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
  }
  const previous = await currentVersion(base)
  const pointer = join(base, `current.${random()}.tmp`)
  await Bun.write(pointer, version)
  await rename(pointer, join(base, "current"))
  for (const name of await readdir(base)) {
    if (/^[0-9a-f]{64}$/.test(name) && name !== version && name !== previous)
      await rm(join(base, name), { recursive: true, force: true })
  }
  return dir
}

const isDirectory = (path: string): Promise<boolean> =>
  stat(path).then(
    (info) => info.isDirectory(),
    () => false,
  )

async function currentVersion(base: string): Promise<string | undefined> {
  try {
    const version = (await readFile(join(base, "current"), "utf8")).trim()
    return /^[0-9a-f]{64}$/.test(version) ? version : undefined
  } catch {
    return undefined
  }
}

/** Downloads the repository's tarball below `<cacheDir>/content/<sha256 of repository + ref>` and returns the unpacked copy; a failed fetch falls back to the last copy. */
export async function fetchRepository(
  source: RemoteSourceOptions,
  { cacheDir, logger, maxBytes = MAX_ARCHIVE_BYTES, maxUnpackedBytes = MAX_UNPACKED_BYTES }: FetchRepositoryOptions,
): Promise<string> {
  const shown = shownOf(source.repository)
  const repository = parseRepository(source.repository)
  if (source.branch !== undefined && source.tag !== undefined)
    throw new ContentError("HAMUR_E5365", `content: ${shown}: set branch or tag, not both`)
  const ref =
    source.branch !== undefined
      ? { kind: "branch" as const, name: source.branch }
      : source.tag !== undefined
        ? { kind: "tag" as const, name: source.tag }
        : undefined
  const token = source.auth?.token || undefined
  const key = new Bun.CryptoHasher("sha256")
    .update(JSON.stringify([source.repository, ref?.kind ?? null, ref?.name ?? null]))
    .digest("hex")
  const base = join(cacheDir, "content", key)
  const redact = (text: string): string => (token ? text.split(token).join("***") : text)
  const fallback = async (reason: string): Promise<string> => {
    const version = await currentVersion(base)
    if (version === undefined || !(await isDirectory(join(base, version)))) {
      throw new ContentError(
        "HAMUR_E5366",
        `content: cannot fetch ${shown} and no cached copy exists (${redact(reason)})`,
      )
    }
    logger?.warn(`using the cached copy of ${shown}`)
    return join(base, version)
  }
  const { url, headers } = archiveRequest(repository, ref, token)
  let bytes: Uint8Array<ArrayBuffer> | undefined
  try {
    const response = await globalThis.fetch(url, { headers })
    if (response.status >= 500 || response.status === 429) return await fallback(String(response.status))
    if (!response.ok) throw new ContentError("HAMUR_E5367", `content: cannot fetch ${shown} (${response.status})`)
    bytes =
      Number(response.headers.get("content-length") ?? 0) > maxBytes
        ? undefined
        : await readCapped(response.body, maxBytes)
  } catch (error) {
    if (error instanceof ContentError) throw error
    return fallback(error instanceof Error ? error.message : String(error))
  }
  if (!bytes)
    throw new ContentError(
      "HAMUR_E5362",
      `content: cannot fetch ${shown} (the archive is larger than ${maxBytes} bytes)`,
    )
  return unpack(bytes, base, shown, maxUnpackedBytes)
}
