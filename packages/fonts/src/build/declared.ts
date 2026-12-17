import { statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { createResolver } from "hamur/kit"
import type { DeclaredFace } from "../scan.ts"
import { rankFaces } from "./fallbacks.ts"

export interface DeclaredScope {
  rootDir: string
  /** The `public/` of the app, then of each layer. */
  publicDirs: string[]
  /** The `publicAssets` of the config. */
  publicAssets: Array<{ dir: string; baseURL?: string }>
}

export interface DeclaredSource {
  file: string
  face: DeclaredFace
}

const FONT_FILE = /\.(?:woff2|woff|ttf|otf)$/i
const REMOTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i
const NAMESPACE = /^[A-Za-z][\w-]+:/

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

function withoutSuffix(url: string): string {
  const ends = [url.indexOf("?"), url.indexOf("#", 1)].filter((at) => at !== -1)
  return ends.length ? url.slice(0, Math.min(...ends)) : url
}

function decoded(path: string): string {
  try {
    return decodeURI(path)
  } catch {
    return path
  }
}

function publicFile(path: string, scope: DeclaredScope): string | undefined {
  const segments = path.slice(1).split("/")
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) return undefined
  for (const dir of scope.publicDirs) {
    const file = join(dir, ...segments)
    if (isFile(file)) return file
  }
  for (const { dir, baseURL = "/" } of scope.publicAssets) {
    if (!path.startsWith(baseURL) || path.length === baseURL.length) continue
    const file = join(resolve(scope.rootDir, dir), ...path.slice(baseURL.length).split("/"))
    if (isFile(file)) return file
  }
  return isFile(path) ? path : undefined
}

function stylesheetFile(path: string, id: string, scope: DeclaredScope): string | undefined {
  const stylesheet = resolve(scope.rootDir, id.replace(NAMESPACE, "").split("?")[0]!)
  if (!path.startsWith("#")) {
    const next = join(dirname(stylesheet), path)
    if (isFile(next)) return next
  }
  try {
    const found = createResolver(stylesheet).resolvePath(path)
    return isFile(found) ? found : undefined
  } catch {
    return undefined
  }
}

/**
 * The font file a stylesheet's `url()` names, found where the asset pipeline looks: next to the stylesheet (`id`, whose
 * namespace is dropped), else a package `imports` key or a package path; a path that starts with `/` in `public/`, written
 * without `app.baseURL`. `undefined` for a remote or `data:` URL, a format other than woff2, woff, ttf and otf, and a file that is not there.
 */
export function declaredFile(url: string, id: string, scope: DeclaredScope): string | undefined {
  const path = withoutSuffix(url.trim())
  if (path === "" || REMOTE.test(path) || !FONT_FILE.test(path)) return undefined
  for (const name of new Set([path, decoded(path)])) {
    const found = name.startsWith("/") ? publicFile(name, scope) : stylesheetFile(name, id, scope)
    if (found) return found
  }
  return undefined
}

/** The face to measure and its file: of the faces that hold `a`, the best ranked one with a file on disk. */
export function declaredSource(faces: DeclaredFace[], id: string, scope: DeclaredScope): DeclaredSource | undefined {
  const candidates = faces
    .filter((face) => face.latin)
    .map((face) => ({
      face,
      src: face.urls.map((url) => ({ url })),
      ...(face.weight !== undefined ? { weight: face.weight } : {}),
      ...(face.style !== undefined ? { style: face.style } : {}),
    }))
  for (const { face } of rankFaces(candidates)) {
    for (const url of face.urls) {
      const file = declaredFile(url, id, scope)
      if (file) return { file, face }
    }
  }
  return undefined
}
