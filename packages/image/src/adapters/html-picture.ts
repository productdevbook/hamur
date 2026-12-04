import { useHead } from "@hamur/adapter-html"
import { applyPlaceholder } from "../runtime/img.ts"
import { picturePreloadLink, type PictureAttributes, type PictureOptions } from "../runtime/picture.ts"
import { escape } from "./html-img.ts"

export type PictureProps = PictureOptions & {
  fetchpriority?: "high" | "low" | "auto"
  [attribute: string]: unknown
}

const tag = (name: string, attributes: object): string => {
  let out = `<${name}`
  for (const [key, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue
    out += value === true ? ` ${key}` : ` ${key}="${escape(value)}"`
  }
  return `${out}>`
}

export function createPicture(attributes: PictureAttributes): (props: PictureProps) => string {
  return function Picture(props) {
    const parts = attributes(props)
    const { sources, img } = parts
    if (props.preload) useHead({ link: [picturePreloadLink(parts)] })
    const image = tag("img", applyPlaceholder(img, props, false))
    return sources.length === 0
      ? image
      : `<picture>${sources.map((source) => tag("source", source)).join("")}${image}</picture>`
  }
}
