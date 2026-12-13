import { createComponent, createSignal, omit, onSettled, type Component } from "solid-js"
import { dynamic, type JSX } from "@solidjs/web"
import { useHead } from "@hamur/adapter-solid"
import { applyPlaceholder, createImgEvents } from "../runtime/img.ts"
import { picturePreloadLink, type PictureAttributes, type PictureOptions } from "../runtime/picture.ts"

export type PictureProps = PictureOptions & {
  fetchpriority?: "high" | "low" | "auto"
} & Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, keyof PictureOptions | "srcset" | "fetchpriority">

const tags = {
  img: dynamic(() => "img", { static: true }),
  picture: dynamic(() => "picture", { static: true }),
  source: dynamic(() => "source", { static: true }),
} as Record<string, Component<Record<string, unknown>>>

const element = (tag: "img" | "picture" | "source", attributes: object): JSX.Element =>
  createComponent(tags[tag]!, attributes as Record<string, unknown>)

export function createPicture(attributes: PictureAttributes): (props: PictureProps) => JSX.Element {
  return function Picture(props) {
    const own = props
    const rest = omit(props, "onLoad", "onError")
    const [isLoaded, setLoaded] = createSignal(false)
    const events = createImgEvents(() => ({ load: own.onLoad as never, error: own.onError as never }), setLoaded)
    let node: HTMLImageElement | undefined
    onSettled(() => {
      if (node) events.replay(node)
    })
    if (props.preload) useHead(() => ({ link: [picturePreloadLink(attributes(rest))] }))
    return (() => {
      const { sources, img } = attributes(rest)
      const image = element("img", {
        onLoad: events.load,
        onError: events.error,
        ...applyPlaceholder(img, rest, isLoaded()),
        ref: [(value: HTMLImageElement) => (node = value), img.ref],
      })
      if (sources.length === 0) return image
      return element("picture", { children: [...sources.map((source) => element("source", source)), image] })
    }) as unknown as JSX.Element
  }
}
