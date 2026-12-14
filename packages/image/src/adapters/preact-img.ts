import { h, type ComponentChildren, type JSX, type Ref } from "preact"
import { useHead } from "@hamur/adapter-preact"
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks"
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
  children?: ComponentChildren | ((state: ImgState) => ComponentChildren)
  ref?: Ref<HTMLImageElement>
} & Omit<
    JSX.IntrinsicElements["img"],
    keyof ImgOptions | "srcset" | "srcSet" | "fetchpriority" | "fetchPriority" | "children" | "ref"
  >

/** The callback ref of the `<img>`: it keeps the node for the event replay and hands it to the app's own `ref`. */
export function useImageRef(ref: Ref<HTMLImageElement> | undefined) {
  const image = useRef<HTMLImageElement | null>(null)
  const attach = useCallback(
    (node: HTMLImageElement | null) => {
      image.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )
  return { image, attach }
}

export function createImg(attributes: ImgAttributes): (props: ImgProps) => ComponentChildren {
  return function Img({ children, onLoad, onError, ref, ...props }) {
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
    const { image, attach } = useImageRef(ref)
    useEffect(() => {
      if (image.current) events.replay(image.current)
    }, [events])
    const attrs = attributes(props)
    const custom = typeof children === "function"
    useEffect(
      () => (custom ? watchImage(attrs, events) : undefined),
      [custom, events, attrs.src, attrs.srcset, attrs.sizes],
    )
    if (props.preload) useHead({ link: [imagePreloadLink(attrs)] })
    const imgAttrs = {
      ...applyPlaceholder(attrs, props, isLoaded),
      onLoad: events.load,
      onError: events.error,
      ref: attach,
    }
    if (typeof children === "function") return children({ imgAttrs, src: String(attrs.src), isLoaded })
    return h("img", imgAttrs)
  }
}
