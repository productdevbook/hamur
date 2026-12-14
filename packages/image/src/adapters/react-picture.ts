import {
  createElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactElement,
  type Ref,
} from "react"
import { useHead } from "@hamur/adapter-react"
import { applyPlaceholder, createImgEvents } from "../runtime/img.ts"
import { picturePreloadLink, type PictureAttributes, type PictureOptions } from "../runtime/picture.ts"
import { useImageRef } from "./react-img.ts"

export type PictureProps = PictureOptions & {
  fetchPriority?: "high" | "low" | "auto"
  ref?: Ref<HTMLImageElement>
} & Omit<ImgHTMLAttributes<HTMLImageElement>, keyof PictureOptions | "srcSet" | "fetchPriority">

const NAMES: Record<string, string> = { srcset: "srcSet", fetchpriority: "fetchPriority" }

const named = (attributes: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(attributes).map(([name, value]) => [NAMES[name] ?? name, value]))

export function createPicture(attributes: PictureAttributes): (props: PictureProps) => ReactElement {
  return function Picture({ fetchPriority, onLoad, onError, ref, ...props }) {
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
    const { image: node, attach } = useImageRef(ref)
    useEffect(() => {
      if (node.current) events.replay(node.current)
    }, [events])
    const parts = attributes({ ...props, fetchpriority: fetchPriority })
    const { sources, img } = parts
    if (props.preload) useHead({ link: [picturePreloadLink(parts)] })
    const imgAttrs = applyPlaceholder(named(img), props, isLoaded, { react: true })
    imgAttrs.onLoad = events.load
    imgAttrs.onError = events.error
    imgAttrs.ref = attach
    if (props.preload) imgAttrs.src = new String(img.src)
    const image = createElement("img", imgAttrs as ImgHTMLAttributes<HTMLImageElement>)
    if (sources.length === 0) return image
    return createElement(
      "picture",
      null,
      ...sources.map((source) => createElement("source", { key: source.type, ...named(source) })),
      image,
    )
  }
}
