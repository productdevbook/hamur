import { defineComponent, h, onMounted, ref, shallowRef, type PropType } from "vue"
import type { ImageMeta } from "hamur"
import type { ImageFit, ImageFormat, ImageModifiers, HamurImagePreset, HamurImageProvider } from "../types.ts"
import { useHead } from "@hamur/adapter-vue"
import type { SizesInput } from "../runtime/sizes.ts"
import { applyPlaceholder, createImgEvents, type ImgPixels } from "../runtime/img.ts"
import { picturePreloadLink, type PictureAttributes } from "../runtime/picture.ts"

export function createPicture(attributes: PictureAttributes) {
  return defineComponent({
    name: "Picture",
    inheritAttrs: false,
    props: {
      src: { type: [String, Object] as PropType<string | ImageMeta>, required: true },
      alt: { type: String },
      width: { type: [Number, String] as PropType<ImgPixels> },
      height: { type: [Number, String] as PropType<ImgPixels> },
      sizes: { type: [String, Object] as PropType<SizesInput> },
      densities: { type: Array as PropType<number[]> },
      format: { type: [String, Array] as PropType<ImageFormat | ImageFormat[]> },
      legacyFormat: { type: String as PropType<ImageFormat> },
      quality: { type: Number },
      fit: { type: String as PropType<ImageFit> },
      modifiers: { type: Object as PropType<ImageModifiers> },
      provider: { type: String as PropType<HamurImageProvider> },
      preset: { type: String as PropType<HamurImagePreset> },
      loading: { type: String as PropType<"lazy" | "eager"> },
      fetchpriority: { type: String as PropType<"high" | "low" | "auto"> },
      preload: { type: Boolean },
      placeholder: { type: String },
      placeholderClass: { type: String },
    },
    setup(props, { attrs, expose }) {
      const isLoaded = ref(false)
      const call = (handler: unknown, event: Event): void => {
        for (const listener of Array.isArray(handler) ? handler : [handler])
          if (typeof listener === "function") listener(event)
      }
      const events = createImgEvents(
        () => ({ load: (event) => call(attrs.onLoad, event), error: (event) => call(attrs.onError, event) }),
        (value) => (isLoaded.value = value),
      )
      const resolve = () => {
        const { onLoad, onError, ...rest } = attrs
        return attributes({ ...props, ...rest })
      }
      if (props.preload) useHead(() => ({ link: [picturePreloadLink(resolve())] }))
      const imgEl = shallowRef<HTMLImageElement | null>(null)
      expose({ imgEl })
      onMounted(() => {
        if (imgEl.value) events.replay(imgEl.value)
      })
      return () => {
        const { sources, img } = resolve()
        const image = h("img", {
          ...applyPlaceholder(img, props, isLoaded.value),
          onLoad: events.load,
          onError: events.error,
          ref: (value: unknown) => (imgEl.value = value as HTMLImageElement | null),
        })
        if (sources.length === 0) return image
        return h("picture", [...sources.map((source) => h("source", source)), image])
      }
    },
  })
}
