export const PLAN_VERSION = 1
export const TOKEN = "LA-EDIT:0"

export type Framework = "react" | "vue"

export type Kind =
  | "config"
  | "package"
  | "index"
  | "locale"
  | "layout"
  | "page"
  | "parent"
  | "load"
  | "handler"
  | "serverUtil"
  | "data"
  | "primitive"
  | "feature"
  | "section"
  | "lazy"
  | "barrel"
  | "util"
  | "composable"
  | "shared"
  | "css"
  | "cssModule"
  | "message"

export interface Edge {
  to: string
  syms: string[]
  dynamic: boolean
}

export interface Node {
  path: string
  kind: Kind
  name: string
  tier: number
  group: number
  edges: Edge[]
  fanIn: number
  edit: boolean
  mode?: "static" | "param" | "params" | "catch-all"
  load?: "call" | "compute" | "data"
  handlerRoute?: string
  handlerMethod?: "GET" | "POST"
  markers: string[]
  keys: number
  state: boolean
  hot: boolean
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const pad = (n: number, width = 2) => String(n).padStart(width, "0")

export const dirOf = (path: string) => path.slice(0, path.lastIndexOf("/"))

export function relativeSpecifier(from: string, to: string): string {
  const a = dirOf(from).split("/")
  const b = to.split("/")
  let i = 0
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++
  const up = a.length - i
  return `${up === 0 ? "./" : "../".repeat(up)}${b.slice(i).join("/")}`
}

export function specifier(from: string, to: string): string {
  if (to.startsWith("app/")) return `#app/${to.slice("app/".length)}`
  if (to.startsWith("shared/")) return `#shared/${to.slice("shared/".length)}`
  return relativeSpecifier(from, to)
}
