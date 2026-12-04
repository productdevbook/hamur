import { serverComponentAttributes } from "hamur/adapter"
import { currentState } from "./context.ts"

const counts = new WeakMap<object, number>()
const outside = {}

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

function hashOf(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return (hash >>> 0).toString(36)
}

/** html has no component ids: the position in the render and a hash of the name and props, so the browser takes the server HTML only for the same component with the same props. */
export function serverComponentId(name: string, text: string): string {
  const render = currentState() ?? outside
  const count = counts.get(render) ?? 0
  counts.set(render, count + 1)
  return `c${count}-${hashOf(`${name}\0${text}`)}`
}

export const isPage = (name: string): boolean => name.startsWith("page:")

export function serverComponentHTML(name: string, uid: string, html: string): string {
  const attributes = Object.entries(serverComponentAttributes(name))
    .map(([key, value]) => ` ${key}="${escape(value)}"`)
    .join("")
  return `<hamur-component name="${escape(name)}" uid="${uid}"${attributes}>${html}</hamur-component>`
}
