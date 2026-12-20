/** The download, size and time limits of a fetched archive. */
export const ARCHIVE_LIMITS = {
  maxDownloadBytes: 100 * 1024 * 1024,
  maxUnpackedBytes: 500 * 1024 * 1024,
  maxFiles: 50_000,
  timeoutMs: 60_000,
}

export type ArchiveLimits = typeof ARCHIVE_LIMITS

/** Where an archive comes from and which of its files are kept. */
export interface ArchiveSource {
  url: string
  /** GitHub, GitLab and npm put every file of an archive in one top folder. */
  strip: boolean
  subdir: string[]
  /** The repo, the subdir's last segment or the URL's file name without `.tar.gz`/`.tgz`. */
  name: string
}

/**
 * Why an archive was refused. `spec`: the `github:`/`gitlab:` form does not parse (`value` is the host); `url`: the `https:` URL does
 * not parse; `credentials`: it holds a user or password; `download`: the request failed (`value` is the reason); `too-large`: more
 * than `maxDownloadBytes` arrived; `unpacked` and `files`: over the unpacked caps (`value` is the cap); `unsafe`: a path could leave
 * the target folder; `link`: a symbolic or hard link; `special`: a device, fifo or other entry that is not a file or a folder.
 */
export type ArchiveProblem =
  "spec" | "url" | "credentials" | "download" | "too-large" | "unpacked" | "files" | "unsafe" | "link" | "special"

export class ArchiveError extends Error {
  constructor(
    readonly problem: ArchiveProblem,
    readonly value: string,
  ) {
    super(`${problem}: ${value}`)
  }
}

const MAX_REDIRECTS = 5
const SEGMENT = /^[A-Za-z0-9._-]+$/
/** The hosts the `github:` and `gitlab:` forms download from, the only ones `HAMUR_LAYER_AUTH` is sent to. */
const ENV_TOKEN_HOSTS = new Set(["codeload.github.com", "gitlab.com"])
const BLOCK = 512

export const isArchiveSpec = (spec: string): boolean => /^(github|gh|gitlab|https):/.test(spec)

/** How messages show a spec: an `https:` URL without its query, fragment or credentials. */
export function archiveDisplay(spec: string): string {
  if (!spec.startsWith("https:")) return spec
  try {
    const url = new URL(spec)
    return url.origin + url.pathname
  } catch {
    const head = spec.split(/[?#]/)[0] ?? ""
    return head.includes("@") ? "https:" : head
  }
}

/** `explicit`, else `envToken` when the URL's host is one of the `github:` and `gitlab:` hosts; never sent to a third-party host. */
export function archiveToken(
  url: string,
  explicit: string | undefined,
  envToken: string | undefined,
): string | undefined {
  return explicit || (ENV_TOKEN_HOSTS.has(new URL(url).hostname) ? envToken : undefined) || undefined
}

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
const plainSegment = (segment: string) => SEGMENT.test(segment) && segment !== "." && segment !== ".."
const refSegment = (segment: string) => segment !== "" && segment !== "." && segment !== ".." && !segment.includes("\\")
const pathOf = (ref: string) => ref.split("/").map(encodeURIComponent).join("/")

function repositorySource(spec: string): ArchiveSource {
  const host = spec.startsWith("gitlab:") ? "gitlab" : "github"
  const body = spec.slice(spec.indexOf(":") + 1)
  const hash = body.indexOf("#")
  const segments = (hash < 0 ? body : body.slice(0, hash)).split("/")
  const ref = hash < 0 ? "HEAD" : body.slice(hash + 1)
  if (segments.length < 2 || !segments.every(plainSegment) || !ref.split("/").every(refSegment))
    throw new ArchiveError("spec", host)
  const [owner, repo, ...subdir] = segments as [string, string, ...string[]]
  const url =
    host === "github"
      ? `https://codeload.github.com/${owner}/${repo}/tar.gz/${pathOf(ref)}`
      : "https://gitlab.com/" +
        owner +
        "/" +
        repo +
        "/-/archive/" +
        pathOf(ref) +
        "/" +
        encodeURIComponent(repo + "-" + ref.replaceAll("/", "-")) +
        ".tar.gz"
  return { url, strip: true, subdir, name: subdir.at(-1) ?? repo }
}

function urlSource(spec: string): ArchiveSource {
  let url: URL
  try {
    url = new URL(spec)
  } catch {
    throw new ArchiveError("url", spec)
  }
  if (url.username || url.password) throw new ArchiveError("credentials", spec)
  const file = url.pathname.split("/").filter(Boolean).at(-1) ?? ""
  let name = file
  try {
    name = decodeURIComponent(file)
  } catch {
    name = file
  }
  return { url: url.href, strip: false, subdir: [], name: name.replace(/\.(tar\.gz|tgz)$/, "") || url.hostname }
}

/** The source of a `github:<owner>/<repo>[/<subdir>][#<ref>]` (alias `gh:`), `gitlab:…` or `https:` spec, checked before any request. */
export const archiveSource = (spec: string): ArchiveSource =>
  spec.startsWith("https:") ? urlSource(spec) : repositorySource(spec)

/** A `.git` folder in any case, also as Windows reads `.git.` or `.git `: its config and hooks run commands later. */
const isGitSegment = (segment: string) => segment.replace(/[. ]+$/, "").toLowerCase() === ".git"

/** The archive path's segments, or `undefined` when it could leave the target folder or write into a `.git` folder. */
function safeSegments(path: string): string[] | undefined {
  if (path.startsWith("/") || path.includes("\\") || path.includes("\0")) return undefined
  const segments = path.split("/").filter((segment) => segment !== ".")
  return segments.some(
    (segment) => segment === "" || segment === ".." || segment.includes(":") || isGitSegment(segment),
  )
    ? undefined
    : segments
}

/** The stream's bytes, or `undefined` once more than `max` have arrived. */
async function readCapped(
  stream: ReadableStream<Uint8Array> | null,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Uint8Array[] = []
  let size = 0
  if (stream) {
    const reader = stream.getReader()
    try {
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
    } finally {
      reader.releaseLock()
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

/** Follows redirects by hand so the token goes to the first URL's origin only, and a redirect only to https. */
async function download(
  url: string,
  token: string | undefined,
  limits: ArchiveLimits,
): Promise<Uint8Array<ArrayBuffer>> {
  const signal = AbortSignal.timeout(limits.timeoutMs)
  const fail = (reason: string): never => {
    throw new ArchiveError("download", token ? reason.split(token).join("***") : reason)
  }
  const failed = (error: unknown): never =>
    fail(signal.aborted ? `no answer within ${limits.timeoutMs / 1000} s` : reasonOf(error))
  const tooLarge = () => new ArchiveError("too-large", String(limits.maxDownloadBytes))
  let target = new URL(url)
  const origin = target.origin
  for (let hop = 0; ; hop++) {
    const headers: Record<string, string> =
      token && target.origin === origin ? { authorization: `Bearer ${token}` } : {}
    let response: Response
    try {
      response = await globalThis.fetch(target, { headers, redirect: "manual", signal })
    } catch (error) {
      return failed(error)
    }
    const location = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null
    if (location !== null) {
      await response.body?.cancel()
      if (hop === MAX_REDIRECTS) fail(`more than ${MAX_REDIRECTS} redirects`)
      target = new URL(location, target)
      if (target.protocol !== "https:") fail("redirected to a URL that is not https:")
      continue
    }
    if (!response.ok) {
      await response.body?.cancel()
      fail(`${response.status} ${response.statusText}`.trim())
    }
    if (Number(response.headers.get("content-length") ?? 0) > limits.maxDownloadBytes) {
      await response.body?.cancel()
      throw tooLarge()
    }
    let bytes: Uint8Array<ArrayBuffer> | undefined
    try {
      bytes = await readCapped(response.body, limits.maxDownloadBytes)
    } catch (error) {
      return failed(error)
    }
    if (!bytes) throw tooLarge()
    return bytes
  }
}

const notTar = () => new ArchiveError("download", "the archive is not a tar file")
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
const field = (header: Uint8Array, start: number, length: number) => {
  const slice = header.subarray(start, start + length)
  const end = slice.indexOf(0)
  return text(end < 0 ? slice : slice.subarray(0, end))
}

/** A numeric header field: octal, or base-256 when its first byte has the high bit set. */
function numeric(header: Uint8Array, start: number, length: number): number {
  const slice = header.subarray(start, start + length)
  if (slice[0]! & 0x80) {
    let value = slice[0]! & 0x7f
    for (const byte of slice.subarray(1)) value = value * 256 + byte
    return value
  }
  const digits = field(header, start, length).trim()
  if (!/^[0-7]*$/.test(digits)) throw notTar()
  return digits ? parseInt(digits, 8) : 0
}

function checksumMatches(header: Uint8Array): boolean {
  let unsigned = 0
  let signed = 0
  for (let index = 0; index < BLOCK; index++) {
    const byte = index >= 148 && index < 156 ? 0x20 : header[index]!
    unsigned += byte
    signed += byte > 127 ? byte - 256 : byte
  }
  const stored = numeric(header, 148, 8)
  return stored === unsigned || stored === signed
}

/** The records of a pax extended header: `<length> <key>=<value>\n`. */
export function paxRecords(bytes: Uint8Array): Map<string, string> {
  const records = new Map<string, string>()
  let at = 0
  while (at < bytes.length) {
    const space = bytes.indexOf(0x20, at)
    if (space < 0) break
    const length = Number(text(bytes.subarray(at, space)))
    if (!Number.isInteger(length) || length <= space - at || bytes[at + length - 1] !== 0x0a) throw notTar()
    const record = text(bytes.subarray(space + 1, at + length - 1))
    const equals = record.indexOf("=")
    if (equals > 0) records.set(record.slice(0, equals), record.slice(equals + 1))
    at += length
  }
  return records
}

/** What the 512 bytes before an entry of a tar say of it. */
export interface TarHeader {
  /** The type flag: `0` or NUL for a file, `5` for a folder, `x` for the pax header of the next entry. */
  type: string
  size: number
  path: string
}

/** Reads a header block, with the records of the pax header before it; throws for a block whose checksum is wrong. */
export function tarHeader(header: Uint8Array, pax: ReadonlyMap<string, string>): TarHeader {
  if (!checksumMatches(header)) throw notTar()
  const type = String.fromCharCode(header[156]!)
  const meta = type === "x" || type === "g" || type === "L" || type === "K"
  const paxSize = meta ? undefined : pax.get("size")
  const prefix = field(header, 257, 6) === "ustar" ? field(header, 345, 155) : ""
  const named = field(header, 0, 100)
  return {
    type,
    size: paxSize !== undefined && /^\d+$/.test(paxSize) ? Number(paxSize) : numeric(header, 124, 12),
    path: pax.get("path") ?? (prefix ? `${prefix}/${named}` : named),
  }
}

/** A tar entry that is not a folder: a regular file with its bytes, or a link or device that fails if it is selected. */
interface TarEntry {
  path: string
  segments: string[]
  kind: "file" | "link" | "special"
  mode: number
  body: Uint8Array<ArrayBuffer>
}

/**
 * The entries of a tar that are not folders. Every entry's path is checked, folders and links included, before anything is written; a
 * tar without its end-of-archive blocks fails as truncated.
 */
function tarEntries(tar: Uint8Array<ArrayBuffer>, limits: ArchiveLimits): TarEntry[] {
  const entries: TarEntry[] = []
  let files = 0
  let ended = false
  let total = 0
  let longName: string | undefined
  let pax = new Map<string, string>()
  for (let at = 0; at + BLOCK <= tar.length;) {
    const header = tar.subarray(at, at + BLOCK)
    if (header.every((byte) => byte === 0)) {
      ended = true
      break
    }
    const { type, size, path: named } = tarHeader(header, pax)
    const start = at + BLOCK
    if (start + size > tar.length) throw new ArchiveError("download", "the archive is truncated")
    const body = tar.subarray(start, start + size)
    at = start + Math.ceil(size / BLOCK) * BLOCK
    if (type === "x") {
      pax = paxRecords(body)
      continue
    }
    if (type === "g" || type === "K") continue
    if (type === "L") {
      longName = field(body, 0, body.length)
      continue
    }
    const path = pax.has("path") ? named : (longName ?? named)
    pax = new Map()
    longName = undefined
    const mode = numeric(header, 100, 8) & 0o7777
    const isFolder = type === "5" || ((type === "0" || type === "\0") && size === 0 && path.endsWith("/"))
    const segments = safeSegments(isFolder ? path.replace(/\/+$/, "") : path)
    if (!segments) throw new ArchiveError("unsafe", path)
    if (isFolder || !segments.length) continue
    if (type === "1" || type === "2") {
      entries.push({ path, segments, kind: "link", mode, body })
      continue
    }
    if (type !== "0" && type !== "\0" && type !== "7") {
      entries.push({ path, segments, kind: "special", mode, body })
      continue
    }
    total += size
    if (total > limits.maxUnpackedBytes) throw new ArchiveError("unpacked", String(limits.maxUnpackedBytes))
    if (++files > limits.maxFiles) throw new ArchiveError("files", String(limits.maxFiles))
    entries.push({ path, segments, kind: "file", mode, body })
  }
  if (!ended) throw new ArchiveError("download", "the archive is truncated")
  return entries
}

/** The archive's files; a gzip archive is decompressed under the unpacked cap before its entries are read. */
async function archiveEntries(bytes: Uint8Array<ArrayBuffer>, limits: ArchiveLimits): Promise<TarEntry[]> {
  let tar: Uint8Array<ArrayBuffer> | undefined = bytes
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try {
      tar = await readCapped(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
        limits.maxUnpackedBytes,
      )
    } catch (error) {
      throw new ArchiveError("download", reasonOf(error))
    }
  } else if (bytes.byteLength > limits.maxUnpackedBytes) tar = undefined
  if (!tar) throw new ArchiveError("unpacked", String(limits.maxUnpackedBytes))
  return tarEntries(tar, limits)
}

/**
 * The files under the source's top folder (stripped) and subdir, by their path below it. An entry outside them is dropped, links
 * included; a link or a device inside them fails.
 */
function selectFiles(entries: TarEntry[], source: ArchiveSource): Map<string, Uint8Array<ArrayBuffer>> {
  const files = new Map<string, Uint8Array<ArrayBuffer>>()
  let top: string | undefined
  for (const entry of entries) {
    let inside = entry.segments
    if (source.strip) {
      if (inside.length < 2) continue
      top ??= inside[0]
      if (inside[0] !== top) continue
      inside = inside.slice(1)
    }
    const { subdir } = source
    if (subdir.length) {
      if (inside.length <= subdir.length || subdir.some((segment, index) => inside[index] !== segment)) continue
      inside = inside.slice(subdir.length)
    }
    if (!inside.length) continue
    if (entry.kind === "link") throw new ArchiveError("link", entry.path)
    if (entry.kind === "special") throw new ArchiveError("special", entry.path)
    files.set(inside.join("/"), entry.body)
  }
  return files
}

/**
 * Downloads the source's archive under `limits`, checks every path in it, and returns the selected files by their
 * path below the top folder and subdir. Throws `ArchiveError`; the caller words it and decides what the files must hold.
 */
export async function fetchArchive(
  source: ArchiveSource,
  token: string | undefined,
  limits: ArchiveLimits = ARCHIVE_LIMITS,
): Promise<Map<string, Uint8Array<ArrayBuffer>>> {
  return selectFiles(await archiveEntries(await download(source.url, token, limits), limits), source)
}

/** A file of a local archive with its permission bits. */
export interface ArchiveFile {
  body: Uint8Array<ArrayBuffer>
  mode: number
}

/**
 * The files of an archive already in memory, by their path, with every path checked before the map is returned. Throws `ArchiveError`;
 * a link or a device fails.
 */
export async function readArchiveFiles(
  bytes: Uint8Array<ArrayBuffer>,
  limits: ArchiveLimits = ARCHIVE_LIMITS,
): Promise<Map<string, ArchiveFile>> {
  const files = new Map<string, ArchiveFile>()
  for (const entry of await archiveEntries(bytes, limits)) {
    if (entry.kind === "link") throw new ArchiveError("link", entry.path)
    if (entry.kind === "special") throw new ArchiveError("special", entry.path)
    files.set(entry.segments.join("/"), { body: entry.body, mode: entry.mode })
  }
  return files
}
