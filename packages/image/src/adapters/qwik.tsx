import {
  $,
  component$,
  useSignal,
  useVisibleTask$,
  type JSXOutput,
  type PropsOf,
  type QRL,
  type Signal,
} from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"
import { getImage, getMeta, getSizes, imgAttributes, pictureAttributes } from "../runtime/index.ts"
import {
  applyPlaceholder,
  imagePreloadLink,
  replayImage,
  watchImage,
  type ImgOptions,
  type ImgState as State,
} from "../runtime/img.ts"
import { picturePreloadLink, type PictureOptions } from "../runtime/picture.ts"

export { getImage, getMeta, getSizes }
export type ImgState = State

type ImageHandler = QRL<(event: Event, element: HTMLImageElement) => void>

type ElementProps = Omit<
  PropsOf<"img">,
  "src" | "alt" | "width" | "height" | "sizes" | "loading" | "srcset" | "onLoad$" | "onError$"
> & {
  fetchpriority?: "high" | "low" | "auto"
  onLoad$?: ImageHandler
  onError$?: ImageHandler
}

export type ImgProps = ImgOptions &
  Omit<ElementProps, keyof ImgOptions> & {
    custom$?: QRL<(state: ImgState) => JSXOutput>
  }

export type PictureProps = PictureOptions & Omit<ElementProps, keyof PictureOptions>

interface ImageProps {
  attrs: Record<string, unknown>
  placeholder?: string
  placeholderClass?: string
  loadImage$?: ImageHandler
  errorImage$?: ImageHandler
  custom$?: QRL<(state: ImgState) => JSXOutput>
}

/** Loads the image of a custom render off the page, which may draw no `<img>` until it loaded. */
const Watch = component$(
  (props: { attrs: Record<string, unknown>; load$: ImageHandler; error$: ImageHandler }) => {
    useVisibleTask$(
      ({ cleanup }) => {
        const listener = (handler$: ImageHandler) => (event: Event) =>
          void handler$(event, event.target as HTMLImageElement)
        cleanup(watchImage(props.attrs, { load: listener(props.load$), error: listener(props.error$) }))
      },
      { strategy: "document-ready" },
    )
    return null
  },
)

/** The `<img>`, apart from `Img` so that a load renders it alone; it has no listener unless a prop asks for one. */
const Image = component$((props: ImageProps) => {
  const loaded: Signal<boolean> = useSignal(false)
  const settled = useSignal("")
  const load$ = $(async (event: Event, element: HTMLImageElement) => {
    if (settled.value === element.src) return
    settled.value = element.src
    loaded.value = true
    await props.loadImage$?.(event, element)
  })
  const error$ = $(async (event: Event, element: HTMLImageElement) => {
    if (settled.value === element.src) return
    settled.value = element.src
    loaded.value = false
    await props.errorImage$?.(event, element)
  })
  const replay$ = $((_: Event, element: HTMLImageElement) => replayImage(element))
  const listens = !!(
    props.custom$ ||
    props.loadImage$ ||
    props.errorImage$ ||
    props.placeholder ||
    props.placeholderClass
  )
  const painted = applyPlaceholder(props.attrs, props, loaded.value)
  const own = painted.onQVisible$ as PropsOf<"img">["onQVisible$"]
  const listeners = listens ? { onLoad$: load$, onError$: error$, onQVisible$: [replay$, own] } : {}
  if (!props.custom$) return <img {...painted} {...(listeners as PropsOf<"img">)} />
  return (
    <>
      {props.custom$({
        imgAttrs: { ...painted, ...listeners },
        src: String(props.attrs.src),
        isLoaded: loaded.value,
      })}
      <Watch attrs={props.attrs} load$={load$} error$={error$} />
    </>
  )
})

/** An `<img>` with the `src`, `srcset`, `sizes` and size of `getSizes`; it runs no code unless a prop listens for its load. */
export const Img = component$((props: ImgProps) => {
  const { custom$, onLoad$, onError$, ...rest } = props
  const attrs = imgAttributes(rest)
  if (props.preload) useHead({ link: [imagePreloadLink(attrs)] })
  return (
    <Image
      attrs={attrs}
      placeholder={props.placeholder}
      placeholderClass={props.placeholderClass}
      loadImage$={onLoad$}
      errorImage$={onError$}
      custom$={custom$}
    />
  )
})

/** A `<picture>` with one `<source>` per format the provider makes, then the `<img>`. */
export const Picture = component$((props: PictureProps) => {
  const { onLoad$, onError$, ...rest } = props
  const parts = pictureAttributes(rest)
  if (props.preload) useHead({ link: [picturePreloadLink(parts)] })
  const image = (
    <Image
      attrs={parts.img}
      placeholder={props.placeholder}
      placeholderClass={props.placeholderClass}
      loadImage$={onLoad$}
      errorImage$={onError$}
    />
  )
  if (parts.sources.length === 0) return image
  return (
    <picture>
      {parts.sources.map((source) => (
        <source key={source.type} {...source} />
      ))}
      {image}
    </picture>
  )
})
