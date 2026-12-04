import { useHead } from "@hamur/adapter-html"
import {
  applyPlaceholder,
  imagePreloadLink,
  type ImgAttributes,
  type ImgOptions,
  type ImgState as State,
} from "../runtime/img.ts"

/** html has no component events: `isLoaded` is `false` and `imgAttrs` holds strings. */
export type ImgState = State<Record<string, string>>

export type ImgProps = ImgOptions & {
  fetchpriority?: "high" | "low" | "auto"
  custom?: (state: ImgState) => string
  [attribute: string]: unknown
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }

export const escape = (value: unknown): string => String(value).replace(/[&<>"]/g, (char) => ESCAPES[char]!)

export function createImg(attributes: ImgAttributes): (props: ImgProps) => string {
  return function Img({ custom, ...props }) {
    const attrs = applyPlaceholder(attributes(props), props, false)
    if (props.preload) useHead({ link: [imagePreloadLink(attrs)] })
    if (custom) {
      const imgAttrs: Record<string, string> = {}
      for (const [name, value] of Object.entries(attrs)) {
        if (value === undefined || value === null || value === false) continue
        imgAttrs[name] = value === true ? "" : String(value)
      }
      return custom({ imgAttrs, src: imgAttrs.src ?? "", isLoaded: false })
    }
    let out = "<img"
    for (const [name, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue
      out += value === true ? ` ${name}` : ` ${name}="${escape(value)}"`
    }
    return `${out}>`
  }
}
