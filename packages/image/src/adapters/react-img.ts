import { createElement, useEffect, useMemo, useRef, useState, type ImgHTMLAttributes, type ReactNode } from "react"
import { useHead } from "@hamur/adapter-react"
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
  fetchPriority?: "high" | "low" | "auto"
  children?: (state: ImgState) => ReactNode
} & Omit<ImgHTMLAttributes<HTMLImageElement>, keyof ImgOptions | "srcSet" | "fetchPriority" | "children">

const NAMES: Record<string, string> = { srcset: "srcSet", fetchpriority: "fetchPriority" }

export function createImg(attributes: ImgAttributes): (props: ImgProps) => ReactNode {
  return function Img({ fetchPriority, children, onLoad, onError, ...props }) {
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
    const attrs = attributes({ ...props, fetchpriority: fetchPriority })
    if (props.preload) useHead({ link: [imagePreloadLink(attrs)] })
    const imgAttrs = applyPlaceholder(
      Object.fromEntries(Object.entries(attrs).map(([name, value]) => [NAMES[name] ?? name, value])),
      props,
      isLoaded,
      { react: true },
    )
    imgAttrs.onLoad = events.load
    imgAttrs.onError = events.error
    imgAttrs.ref = image
    // react-dom writes its own preload link for an eager <img> with a string src; a String object makes it skip, so the head manager holds the only one
    if (props.preload) imgAttrs.src = new String(imgAttrs.src)
    if (children) return children({ imgAttrs, src: String(attrs.src), isLoaded })
    return createElement("img", imgAttrs as ImgHTMLAttributes<HTMLImageElement>)
  }
}
