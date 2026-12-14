import { h, type JSX, type Ref, type VNode } from "preact"
import { useHead } from "@hamur/adapter-preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { applyPlaceholder, createImgEvents } from "../runtime/img.ts"
import { picturePreloadLink, type PictureAttributes, type PictureOptions } from "../runtime/picture.ts"
import { useImageRef } from "./preact-img.ts"

export type PictureProps = PictureOptions & {
  fetchpriority?: "high" | "low" | "auto"
  ref?: Ref<HTMLImageElement>
} & Omit<
    JSX.IntrinsicElements["img"],
    keyof PictureOptions | "srcset" | "srcSet" | "fetchpriority" | "fetchPriority" | "ref"
  >

export function createPicture(attributes: PictureAttributes): (props: PictureProps) => VNode {
  return function Picture({ onLoad, onError, ref, ...props }) {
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
    const parts = attributes(props)
    const { sources, img } = parts
    if (props.preload) useHead({ link: [picturePreloadLink(parts)] })
    const image = h("img", {
      ...applyPlaceholder(img, props, isLoaded),
      onLoad: events.load,
      onError: events.error,
      ref: attach,
    }) as VNode
    if (sources.length === 0) return image
    return h("picture", null, ...sources.map((source) => h("source", { key: source.type, ...source })), image)
  }
}
