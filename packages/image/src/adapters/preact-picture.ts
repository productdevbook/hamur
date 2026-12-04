import { h, type JSX, type VNode } from "preact"
import { useHead } from "@hamur/adapter-preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { applyPlaceholder, createImgEvents } from "../runtime/img.ts"
import { picturePreloadLink, type PictureAttributes, type PictureOptions } from "../runtime/picture.ts"

export type PictureProps = PictureOptions & {
  fetchpriority?: "high" | "low" | "auto"
} & Omit<JSX.IntrinsicElements["img"], keyof PictureOptions | "srcset" | "srcSet" | "fetchpriority" | "fetchPriority">

export function createPicture(attributes: PictureAttributes): (props: PictureProps) => VNode {
  return function Picture({ onLoad, onError, ...props }) {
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
    const node = useRef<HTMLImageElement | null>(null)
    useEffect(() => {
      if (node.current) events.replay(node.current)
    }, [events])
    const parts = attributes(props)
    const { sources, img } = parts
    if (props.preload) useHead({ link: [picturePreloadLink(parts)] })
    const image = h("img", {
      ...applyPlaceholder(img, props, isLoaded),
      onLoad: events.load,
      onError: events.error,
      ref: node,
    }) as VNode
    if (sources.length === 0) return image
    return h("picture", null, ...sources.map((source) => h("source", { key: source.type, ...source })), image)
  }
}
