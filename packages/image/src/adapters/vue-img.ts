import { defineComponent, h, onMounted, ref, shallowRef, watchEffect, type PropType, type VNodeChild } from "vue"
import type { ImageMeta } from "hamur"
import type { ImageFit, ImageFormat, ImageModifiers, HamurImagePreset, HamurImageProvider } from "../types.ts"
import { useHead } from "@hamur/adapter-vue"
import type { SizesInput } from "../runtime/sizes.ts"
import {
  applyPlaceholder,
  createImgEvents,
  imagePreloadLink,
  watchImage,
  type ImgAttributes,
  type ImgPixels,
  type ImgState,
} from "../runtime/img.ts"

const call = (handler: unknown, event: Event): void => {
  for (const listener of Array.isArray(handler) ? handler : [handler])
    if (typeof listener === "function") listener(event)
}

export function createImg(attributes: ImgAttributes) {
  return defineComponent({
    name: "Img",
    inheritAttrs: false,
    props: {
      src: { type: [String, Object] as PropType<string | ImageMeta>, required: true },
      alt: { type: String },
      width: { type: [Number, String] as PropType<ImgPixels> },
      height: { type: [Number, String] as PropType<ImgPixels> },
      sizes: { type: [String, Object] as PropType<SizesInput> },
      densities: { type: Array as PropType<number[]> },
      format: { type: String as PropType<ImageFormat> },
      quality: { type: Number },
      fit: { type: String as PropType<ImageFit> },
      modifiers: { type: Object as PropType<ImageModifiers> },
      provider: { type: String as PropType<HamurImageProvider> },
      preset: { type: String as PropType<HamurImagePreset> },
      loading: { type: String as PropType<"lazy" | "eager"> },
      fetchpriority: { type: String as PropType<"high" | "low" | "auto"> },
      placeholder: { type: String },
      placeholderClass: { type: String },
      preload: { type: Boolean },
      custom: { type: Function as PropType<(state: ImgState) => VNodeChild> },
    },
    setup(props, { attrs, slots, expose }) {
      const isLoaded = ref(false)
      const events = createImgEvents(
        () => ({ load: (event) => call(attrs.onLoad, event), error: (event) => call(attrs.onError, event) }),
        (value) => (isLoaded.value = value),
      )
      const resolve = () => {
        const { custom, ...own } = props
        const { onLoad, onError, ...rest } = attrs
        return attributes({ ...own, ...rest })
      }
      if (props.preload) useHead(() => ({ link: [imagePreloadLink(resolve())] }))
      const imgEl = shallowRef<HTMLImageElement | null>(null)
      expose({ imgEl })
      const mounted = ref(false)
      onMounted(() => {
        mounted.value = true
        if (imgEl.value) events.replay(imgEl.value)
      })
      watchEffect((onCleanup) => {
        if (mounted.value && (props.custom ?? slots.default)) onCleanup(watchImage(resolve(), events))
      })
      return () => {
        const computed = resolve()
        const imgAttrs = {
          ...applyPlaceholder(computed, props, isLoaded.value),
          onLoad: events.load,
          onError: events.error,
          ref: (node: unknown) => (imgEl.value = node as HTMLImageElement | null),
        }
        const render = props.custom ?? slots.default
        if (render) return render({ imgAttrs, src: String(computed.src), isLoaded: isLoaded.value })
        return h("img", imgAttrs)
      }
    },
  })
}
