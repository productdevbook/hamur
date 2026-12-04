import { h, type ComponentChildren, type JSX } from "preact"
import { useHead } from "@hamur/adapter-preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import {
  applyPlaceholder,
  createImgEvents,
  imagePreloadLink,
  type ImgAttributes,
  type ImgOptions,
  type ImgState as State,
} from "../runtime/img.ts"

export type ImgState = State

export type ImgProps = ImgOptions & {
  fetchpriority?: "high" | "low" | "auto"
  children?: ComponentChildren | ((state: ImgState) => ComponentChildren)
} & Omit<
    JSX.IntrinsicElements["img"],
    keyof ImgOptions | "srcset" | "srcSet" | "fetchpriority" | "fetchPriority" | "children"
  >

export function createImg(attributes: ImgAttributes): (props: ImgProps) => ComponentChildren {
  return function Img({ children, onLoad, onError, ...props }) {
    const [isLoaded, setLoaded] = useState(false)
    const handlers = useRef({ onLoad, onError })
    handlers.current = { onLoad, onError }
    const events = useMemo(
      () =>
        createImgEvents(
          () => ({ load: handlers.current.onLoad as never, error: handlers.current.onError as never }),
          setLoaded,
        ),
      [],
    )
    const image = useRef<HTMLImageElement | null>(null)
    useEffect(() => {
      if (image.current) events.replay(image.current)
    }, [events])
    const attrs = attributes(props)
    if (props.preload) useHead({ link: [imagePreloadLink(attrs)] })
    const imgAttrs = {
      ...applyPlaceholder(attrs, props, isLoaded),
      onLoad: events.load,
      onError: events.error,
      ref: image,
    }
    if (typeof children === "function") return children({ imgAttrs, src: String(attrs.src), isLoaded })
    return h("img", imgAttrs)
  }
}
