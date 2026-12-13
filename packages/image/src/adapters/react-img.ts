import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react"
import { useHead } from "@hamur/adapter-react"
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
  fetchPriority?: "high" | "low" | "auto"
  children?: (state: ImgState) => ReactNode
  ref?: Ref<HTMLImageElement>
} & Omit<ImgHTMLAttributes<HTMLImageElement>, keyof ImgOptions | "srcSet" | "fetchPriority" | "children">

const NAMES: Record<string, string> = { srcset: "srcSet", fetchpriority: "fetchPriority" }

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

export function createImg(attributes: ImgAttributes): (props: ImgProps) => ReactNode {
  return function Img({ fetchPriority, children, onLoad, onError, ref, ...props }) {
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
    const attrs = attributes({ ...props, fetchpriority: fetchPriority })
    const custom = children !== undefined
    useEffect(
      () => (custom ? watchImage(attrs, events) : undefined),
      [custom, events, attrs.src, attrs.srcset, attrs.sizes],
    )
    if (props.preload) useHead({ link: [imagePreloadLink(attrs)] })
    const imgAttrs = applyPlaceholder(
      Object.fromEntries(Object.entries(attrs).map(([name, value]) => [NAMES[name] ?? name, value])),
      props,
      isLoaded,
      { react: true },
    )
    imgAttrs.onLoad = events.load
    imgAttrs.onError = events.error
    imgAttrs.ref = attach
    // react-dom writes its own preload link for an eager <img> with a string src; a String object makes it skip, so the head manager holds the only one
    if (props.preload) imgAttrs.src = new String(imgAttrs.src)
    if (children) return children({ imgAttrs, src: String(attrs.src), isLoaded })
    return createElement("img", imgAttrs as ImgHTMLAttributes<HTMLImageElement>)
  }
}
