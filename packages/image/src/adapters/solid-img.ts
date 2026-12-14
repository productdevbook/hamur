import { createComponent, createEffect, createSignal, omit, onSettled, type Component } from "solid-js"
import { dynamic, type JSX } from "@solidjs/web"
import { useHead } from "@hamur/adapter-solid"
import {
  applyPlaceholder,
  createImgEvents,
  imagePreloadLink,
  watchImage,
  type ImgAttributes,
  type ImgOptions,
  type ImgState as State,
} from "../runtime/img.ts"

export type ImgState = State

export type ImgProps = ImgOptions & {
  fetchpriority?: "high" | "low" | "auto"
  children?: ((state: ImgState) => JSX.Element) | JSX.Element
} & Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, keyof ImgOptions | "srcset" | "fetchpriority" | "children">

const Image = dynamic(() => "img", { static: true }) as Component<Record<string, unknown>>

export function createImg(attributes: ImgAttributes): (props: ImgProps) => JSX.Element {
  return function Img(props) {
    const own = props
    const rest = omit(props, "children", "onLoad", "onError")
    const [isLoaded, setLoaded] = createSignal(false)
    const events = createImgEvents(() => ({ load: own.onLoad as never, error: own.onError as never }), setLoaded)
    let image: HTMLImageElement | undefined
    onSettled(() => {
      if (image) events.replay(image)
    })
    createEffect(
      () => (typeof own.children === "function" ? attributes(rest) : undefined),
      (attrs) => (attrs ? watchImage(attrs, events) : undefined),
    )
    if (props.preload) useHead(() => ({ link: [imagePreloadLink(attributes(rest))] }))
    return (() => {
      const attrs = attributes(rest)
      const imgAttrs = {
        onLoad: events.load,
        onError: events.error,
        ...applyPlaceholder(attrs, rest, isLoaded()),
        ref: [(node: HTMLImageElement) => (image = node), attrs.ref],
      }
      const child = own.children
      if (typeof child === "function")
        return (child as (state: ImgState) => JSX.Element)({ imgAttrs, src: String(attrs.src), isLoaded: isLoaded() })
      return createComponent(Image, imgAttrs)
    }) as unknown as JSX.Element
  }
}
