// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/image
declare module "@hamur/image" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  export type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  export interface HamurImagePresets {}
  export type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  export interface HamurImageProviders {}
  export type ImageBlobAnswer =
    | boolean
    | string
    | {
        pathname: string
        public: true
      }
  export interface ImageBlobStore {
    get(pathname: string): Promise<Blob | undefined>
    allow?(key: string, event: HamurEvent): ImageBlobAnswer | Promise<ImageBlobAnswer>
  }
  export type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  export type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  export { ImageMeta } from "hamur"
  export interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  export type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  export interface ImageOptions {
    provider?: string
    providers?: Record<string, ImageProviderConfig>
    presets?: Record<string, ImagePreset>
    screens?: Record<string, number>
    densities?: number[]
    widths?: number[]
    format?: ImageFormat[]
    quality?: number
    domains?: string[]
    alias?: Record<string, string>
    dir?: string
    maxPixels?: number
    maxBytes?: number
    prerender?: string[]
    sources?: {
      blob?: {
        prefix: string
      }
    }
    endpoint?: {
      path?: string
      maxAge?: number
    }
  }
  interface ImagePreset {
    provider?: string
    modifiers: ImageModifiers
    sizes?: SizesInput
    densities?: number[]
  }
  export interface ImageProvider {
    formats: readonly ImageFormat[]
    negotiates: boolean
    fits: readonly ImageFit[]
    modifiers: readonly string[]
    getImage(src: string, ctx: ImageProviderContext): string
  }
  interface ImageProviderConfig {
    provider?: string
    options?: Record<string, unknown>
    modifiers?: ImageModifiers
  }
  export interface ImageProviderContext {
    modifiers: ImageModifiers
    options: Record<string, unknown>
    baseURL: string
  }
  export interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  type SizesInput = string | Readonly<Record<string, string | number>>
  export function addImageBlobStore(path: string, prefix: string): void
  const _default: import("hamur/kit").HamurModule<ImageOptions, ImageOptions>
  export { _default as default }
}

// @hamur/image/server
declare module "@hamur/image/server" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/react
declare module "@hamur/image/react" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export const Img: (props: import("./src/adapters/react-img.ts").ImgProps) => import("react").ReactNode
  interface ImgCommonOptions {
    src: string | ImageMeta
    alt: string
    width?: ImgPixels
    height?: ImgPixels
    sizes?: SizesInput
    densities?: number[]
    format?: ImageFormat
    quality?: number
    fit?: ImageFit
    preset?: HamurImagePreset
    loading?: "lazy" | "eager"
    preload?: boolean
    placeholder?: string
    placeholderClass?: string
  }
  type ImgOptions = ImgCommonOptions & ImageProviderChoice
  type ImgPixels = number | `${number}` | `${number}px`
  export type ImgProps = ImgOptions & {
    fetchPriority?: "high" | "low" | "auto"
    children?: (state: ImgState) => ReactNode
    ref?: Ref<HTMLImageElement>
  } & Omit<ImgHTMLAttributes<HTMLImageElement>, keyof ImgOptions | "srcSet" | "fetchPriority" | "children">
  export type ImgState = State
  interface ImgState<Attributes extends object = Record<string, unknown>> {
    imgAttrs: Attributes
    src: string
    isLoaded: boolean
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export const Picture: (props: import("./src/adapters/react-picture.ts").PictureProps) => import("react").ReactElement
  type PictureOptions = Omit<ImgCommonOptions, "format"> &
    ImageProviderChoice & {
      format?: ImageFormat | ImageFormat[]
      legacyFormat?: ImageFormat
    }
  export type PictureProps = PictureOptions & {
    fetchPriority?: "high" | "low" | "auto"
    ref?: Ref<HTMLImageElement>
  } & Omit<ImgHTMLAttributes<HTMLImageElement>, keyof PictureOptions | "srcSet" | "fetchPriority">
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/vue
declare module "@hamur/image/vue" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export const Img: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      src: {
        type: import("vue").PropType<string | import("hamur").ImageMeta>
        required: true
      }
      alt: {
        type: StringConstructor
      }
      width: {
        type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
      }
      height: {
        type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
      }
      sizes: {
        type: import("vue").PropType<import("./src/runtime/sizes.ts").SizesInput>
      }
      densities: {
        type: import("vue").PropType<number[]>
      }
      format: {
        type: import("vue").PropType<import("./src/types.ts").ImageFormat>
      }
      quality: {
        type: NumberConstructor
      }
      fit: {
        type: import("vue").PropType<import("./src/types.ts").ImageFit>
      }
      modifiers: {
        type: import("vue").PropType<import("./src/types.ts").ImageModifiers>
      }
      provider: {
        type: import("vue").PropType<import("./src/types.ts").HamurImageProvider>
      }
      preset: {
        type: import("vue").PropType<import("./src/types.ts").HamurImagePreset>
      }
      loading: {
        type: import("vue").PropType<"lazy" | "eager">
      }
      fetchpriority: {
        type: import("vue").PropType<"high" | "low" | "auto">
      }
      placeholder: {
        type: StringConstructor
      }
      placeholderClass: {
        type: StringConstructor
      }
      preload: {
        type: BooleanConstructor
      }
      custom: {
        type: import("vue").PropType<(state: import("./src/runtime/img.ts").ImgState) => import("vue").VNodeChild>
      }
    }>,
    () => import("vue").VNodeChild,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        src: {
          type: import("vue").PropType<string | import("hamur").ImageMeta>
          required: true
        }
        alt: {
          type: StringConstructor
        }
        width: {
          type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
        }
        height: {
          type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
        }
        sizes: {
          type: import("vue").PropType<import("./src/runtime/sizes.ts").SizesInput>
        }
        densities: {
          type: import("vue").PropType<number[]>
        }
        format: {
          type: import("vue").PropType<import("./src/types.ts").ImageFormat>
        }
        quality: {
          type: NumberConstructor
        }
        fit: {
          type: import("vue").PropType<import("./src/types.ts").ImageFit>
        }
        modifiers: {
          type: import("vue").PropType<import("./src/types.ts").ImageModifiers>
        }
        provider: {
          type: import("vue").PropType<import("./src/types.ts").HamurImageProvider>
        }
        preset: {
          type: import("vue").PropType<import("./src/types.ts").HamurImagePreset>
        }
        loading: {
          type: import("vue").PropType<"lazy" | "eager">
        }
        fetchpriority: {
          type: import("vue").PropType<"high" | "low" | "auto">
        }
        placeholder: {
          type: StringConstructor
        }
        placeholderClass: {
          type: StringConstructor
        }
        preload: {
          type: BooleanConstructor
        }
        custom: {
          type: import("vue").PropType<(state: import("./src/runtime/img.ts").ImgState) => import("vue").VNodeChild>
        }
      }>
    > &
      Readonly<{}>,
    {
      preload: boolean
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  type ImgPixels = number | `${number}` | `${number}px`
  interface ImgState<Attributes extends object = Record<string, unknown>> {
    imgAttrs: Attributes
    src: string
    isLoaded: boolean
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export const Picture: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      src: {
        type: import("vue").PropType<string | import("hamur").ImageMeta>
        required: true
      }
      alt: {
        type: StringConstructor
      }
      width: {
        type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
      }
      height: {
        type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
      }
      sizes: {
        type: import("vue").PropType<import("./src/runtime/sizes.ts").SizesInput>
      }
      densities: {
        type: import("vue").PropType<number[]>
      }
      format: {
        type: import("vue").PropType<import("./src/types.ts").ImageFormat | import("./src/types.ts").ImageFormat[]>
      }
      legacyFormat: {
        type: import("vue").PropType<import("./src/types.ts").ImageFormat>
      }
      quality: {
        type: NumberConstructor
      }
      fit: {
        type: import("vue").PropType<import("./src/types.ts").ImageFit>
      }
      modifiers: {
        type: import("vue").PropType<import("./src/types.ts").ImageModifiers>
      }
      provider: {
        type: import("vue").PropType<import("./src/types.ts").HamurImageProvider>
      }
      preset: {
        type: import("vue").PropType<import("./src/types.ts").HamurImagePreset>
      }
      loading: {
        type: import("vue").PropType<"lazy" | "eager">
      }
      fetchpriority: {
        type: import("vue").PropType<"high" | "low" | "auto">
      }
      preload: {
        type: BooleanConstructor
      }
      placeholder: {
        type: StringConstructor
      }
      placeholderClass: {
        type: StringConstructor
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        src: {
          type: import("vue").PropType<string | import("hamur").ImageMeta>
          required: true
        }
        alt: {
          type: StringConstructor
        }
        width: {
          type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
        }
        height: {
          type: import("vue").PropType<import("./src/runtime/img.ts").ImgPixels>
        }
        sizes: {
          type: import("vue").PropType<import("./src/runtime/sizes.ts").SizesInput>
        }
        densities: {
          type: import("vue").PropType<number[]>
        }
        format: {
          type: import("vue").PropType<import("./src/types.ts").ImageFormat | import("./src/types.ts").ImageFormat[]>
        }
        legacyFormat: {
          type: import("vue").PropType<import("./src/types.ts").ImageFormat>
        }
        quality: {
          type: NumberConstructor
        }
        fit: {
          type: import("vue").PropType<import("./src/types.ts").ImageFit>
        }
        modifiers: {
          type: import("vue").PropType<import("./src/types.ts").ImageModifiers>
        }
        provider: {
          type: import("vue").PropType<import("./src/types.ts").HamurImageProvider>
        }
        preset: {
          type: import("vue").PropType<import("./src/types.ts").HamurImagePreset>
        }
        loading: {
          type: import("vue").PropType<"lazy" | "eager">
        }
        fetchpriority: {
          type: import("vue").PropType<"high" | "low" | "auto">
        }
        preload: {
          type: BooleanConstructor
        }
        placeholder: {
          type: StringConstructor
        }
        placeholderClass: {
          type: StringConstructor
        }
      }>
    > &
      Readonly<{}>,
    {
      preload: boolean
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/preact
declare module "@hamur/image/preact" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export const Img: (props: import("./src/adapters/preact-img.ts").ImgProps) => import("preact").ComponentChildren
  interface ImgCommonOptions {
    src: string | ImageMeta
    alt: string
    width?: ImgPixels
    height?: ImgPixels
    sizes?: SizesInput
    densities?: number[]
    format?: ImageFormat
    quality?: number
    fit?: ImageFit
    preset?: HamurImagePreset
    loading?: "lazy" | "eager"
    preload?: boolean
    placeholder?: string
    placeholderClass?: string
  }
  type ImgOptions = ImgCommonOptions & ImageProviderChoice
  type ImgPixels = number | `${number}` | `${number}px`
  export type ImgProps = ImgOptions & {
    fetchpriority?: "high" | "low" | "auto"
    children?: ComponentChildren | ((state: ImgState) => ComponentChildren)
    ref?: Ref<HTMLImageElement>
  } & Omit<
      JSX.IntrinsicElements["img"],
      keyof ImgOptions | "srcset" | "srcSet" | "fetchpriority" | "fetchPriority" | "children" | "ref"
    >
  export type ImgState = State
  interface ImgState<Attributes extends object = Record<string, unknown>> {
    imgAttrs: Attributes
    src: string
    isLoaded: boolean
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export const Picture: (props: import("./src/adapters/preact-picture.ts").PictureProps) => import("preact").VNode
  type PictureOptions = Omit<ImgCommonOptions, "format"> &
    ImageProviderChoice & {
      format?: ImageFormat | ImageFormat[]
      legacyFormat?: ImageFormat
    }
  export type PictureProps = PictureOptions & {
    fetchpriority?: "high" | "low" | "auto"
    ref?: Ref<HTMLImageElement>
  } & Omit<
      JSX.IntrinsicElements["img"],
      keyof PictureOptions | "srcset" | "srcSet" | "fetchpriority" | "fetchPriority" | "ref"
    >
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/svelte
declare module "@hamur/image/svelte" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export { default as Img } from "./src/adapters/Img.svelte"
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export { default as Picture } from "./src/adapters/Picture.svelte"
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/solid
declare module "@hamur/image/solid" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export const Img: (props: import("./src/adapters/solid-img.ts").ImgProps) => import("@solidjs/web").JSX.Element
  interface ImgCommonOptions {
    src: string | ImageMeta
    alt: string
    width?: ImgPixels
    height?: ImgPixels
    sizes?: SizesInput
    densities?: number[]
    format?: ImageFormat
    quality?: number
    fit?: ImageFit
    preset?: HamurImagePreset
    loading?: "lazy" | "eager"
    preload?: boolean
    placeholder?: string
    placeholderClass?: string
  }
  type ImgOptions = ImgCommonOptions & ImageProviderChoice
  type ImgPixels = number | `${number}` | `${number}px`
  export type ImgProps = ImgOptions & {
    fetchpriority?: "high" | "low" | "auto"
    children?: ((state: ImgState) => JSX.Element) | JSX.Element
  } & Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, keyof ImgOptions | "srcset" | "fetchpriority" | "children">
  export type ImgState = State
  interface ImgState<Attributes extends object = Record<string, unknown>> {
    imgAttrs: Attributes
    src: string
    isLoaded: boolean
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export const Picture: (
    props: import("./src/adapters/solid-picture.ts").PictureProps,
  ) => import("@solidjs/web").JSX.Element
  type PictureOptions = Omit<ImgCommonOptions, "format"> &
    ImageProviderChoice & {
      format?: ImageFormat | ImageFormat[]
      legacyFormat?: ImageFormat
    }
  export type PictureProps = PictureOptions & {
    fetchpriority?: "high" | "low" | "auto"
  } & Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, keyof PictureOptions | "srcset" | "fetchpriority">
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/html
declare module "@hamur/image/html" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export const Img: (props: import("./src/adapters/html-img.ts").ImgProps) => string
  interface ImgCommonOptions {
    src: string | ImageMeta
    alt: string
    width?: ImgPixels
    height?: ImgPixels
    sizes?: SizesInput
    densities?: number[]
    format?: ImageFormat
    quality?: number
    fit?: ImageFit
    preset?: HamurImagePreset
    loading?: "lazy" | "eager"
    preload?: boolean
    placeholder?: string
    placeholderClass?: string
  }
  type ImgOptions = ImgCommonOptions & ImageProviderChoice
  type ImgPixels = number | `${number}` | `${number}px`
  export type ImgProps = ImgOptions & {
    fetchpriority?: "high" | "low" | "auto"
    custom?: (state: ImgState) => string
    [attribute: string]: unknown
  }
  export type ImgState = State<Record<string, string>>
  interface ImgState<Attributes extends object = Record<string, unknown>> {
    imgAttrs: Attributes
    src: string
    isLoaded: boolean
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export const Picture: (props: import("./src/adapters/html-picture.ts").PictureProps) => string
  type PictureOptions = Omit<ImgCommonOptions, "format"> &
    ImageProviderChoice & {
      format?: ImageFormat | ImageFormat[]
      legacyFormat?: ImageFormat
    }
  export type PictureProps = PictureOptions & {
    fetchpriority?: "high" | "low" | "auto"
    [attribute: string]: unknown
  }
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/qwik
declare module "@hamur/image/qwik" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type ElementProps = Omit<
    PropsOf<"img">,
    "src" | "alt" | "width" | "height" | "sizes" | "loading" | "srcset" | "onLoad$" | "onError$"
  > & {
    fetchpriority?: "high" | "low" | "auto"
    onLoad$?: ImageHandler
    onError$?: ImageHandler
  }
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  type ImageHandler = QRL<(event: Event, element: HTMLImageElement) => void>
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export const Img: import("@qwik.dev/core/public.js").Component<ImgProps>
  interface ImgCommonOptions {
    src: string | ImageMeta
    alt: string
    width?: ImgPixels
    height?: ImgPixels
    sizes?: SizesInput
    densities?: number[]
    format?: ImageFormat
    quality?: number
    fit?: ImageFit
    preset?: HamurImagePreset
    loading?: "lazy" | "eager"
    preload?: boolean
    placeholder?: string
    placeholderClass?: string
  }
  type ImgOptions = ImgCommonOptions & ImageProviderChoice
  type ImgPixels = number | `${number}` | `${number}px`
  export type ImgProps = ImgOptions &
    Omit<ElementProps, keyof ImgOptions> & {
      custom$?: QRL<(state: ImgState) => JSXOutput>
    }
  export type ImgState = State
  interface ImgState<Attributes extends object = Record<string, unknown>> {
    imgAttrs: Attributes
    src: string
    isLoaded: boolean
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export const Picture: import("@qwik.dev/core/public.js").Component<PictureProps>
  type PictureOptions = Omit<ImgCommonOptions, "format"> &
    ImageProviderChoice & {
      format?: ImageFormat | ImageFormat[]
      legacyFormat?: ImageFormat
    }
  export type PictureProps = PictureOptions & Omit<ElementProps, keyof PictureOptions>
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}

// @hamur/image/angular
declare module "@hamur/image/angular" {
  type CommonModifier = "width" | "height" | "fit" | "format" | "quality"
  type GetSizesOptions = {
    preset?: HamurImagePreset
    sizes?: SizesInput
    width?: number
    height?: number
    densities?: number[]
  } & ImageProviderChoice
  type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string
  interface HamurImagePresets {}
  type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
  interface HamurImageProviders {}
  interface ImageApi {
    getImage<P extends HamurImageProvider = HamurImageProvider>(
      src: string | ImageMeta,
      modifiers?: ImageModifiersOf<P>,
      options?: ImageCallOptions & {
        provider?: P
      },
    ): {
      url: string
    }
    getSizes(src: string | ImageMeta, options: GetSizesOptions): ImageSizes
    getMeta(src: string | ImageMeta): ImageMeta | undefined
  }
  interface ImageCallOptions {
    provider?: HamurImageProvider
    preset?: HamurImagePreset
  }
  type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"
  type ImageFormat = "avif" | "webp" | "jpeg" | "png"
  interface ImageModifiers {
    width?: number
    height?: number
    fit?: ImageFit
    format?: ImageFormat
    quality?: number
    rotate?: 90 | 180 | 270
    flip?: boolean
    flop?: boolean
    background?: string
    blur?: number
    [provider: string]: string | number | boolean | undefined
  }
  type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>
  type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>
  interface ImageSizes {
    src: string
    srcset?: string
    sizes?: string
    width?: number
    height?: number
  }
  export class Img implements OnInit {
    readonly src: import("@angular/core/types/core.js").InputSignal<string | ImageMeta>
    readonly alt: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly width: import("@angular/core/types/core.js").InputSignal<string | number | undefined>
    readonly height: import("@angular/core/types/core.js").InputSignal<string | number | undefined>
    readonly sizes: import("@angular/core/types/core.js").InputSignal<SizesInput | undefined>
    readonly densities: import("@angular/core/types/core.js").InputSignal<number[] | undefined>
    readonly format: import("@angular/core/types/core.js").InputSignal<ImageFormat | undefined>
    readonly quality: import("@angular/core/types/core.js").InputSignalWithTransform<number | undefined, unknown>
    readonly fit: import("@angular/core/types/core.js").InputSignal<ImageFit | undefined>
    readonly modifiers: import("@angular/core/types/core.js").InputSignal<ImageModifiers | undefined>
    readonly provider: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly preset: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly loading: import("@angular/core/types/core.js").InputSignal<"eager" | "lazy" | undefined>
    readonly decoding: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly fetchpriority: import("@angular/core/types/core.js").InputSignal<"auto" | "high" | "low" | undefined>
    readonly preload: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly placeholder: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly placeholderClass: import("@angular/core/types/core.js").InputSignal<string | undefined>
    private readonly injector
    private readonly loaded
    private readonly events
    private readonly resolved
    protected readonly attrs: import("@angular/core/types/_chrome_dev_tools_performance-chunk.js").Signal<
      Record<string, string | null>
    >
    protected readonly painted: import("@angular/core/types/_chrome_dev_tools_performance-chunk.js").Signal<
      Record<string, string>
    >
    protected readonly paintedClass: import("@angular/core/types/_chrome_dev_tools_performance-chunk.js").Signal<string>
    constructor()
    ngOnInit(): void
  }
  type ModifiersIn<R, P extends string> = [keyof R] extends [never]
    ? ImageModifiers
    : [keyof R & string] extends [P]
      ? ImageModifiers
      : P extends keyof R
        ? R[P] extends string
          ? string extends R[P]
            ? ImageModifiers
            : {
                [K in CommonModifier | R[P]]?: ImageModifiers[K]
              }
          : ImageModifiers
        : ImageModifiers
  export class Picture implements OnInit {
    readonly src: import("@angular/core/types/core.js").InputSignal<string | ImageMeta>
    readonly alt: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly width: import("@angular/core/types/core.js").InputSignal<string | number | undefined>
    readonly height: import("@angular/core/types/core.js").InputSignal<string | number | undefined>
    readonly sizes: import("@angular/core/types/core.js").InputSignal<SizesInput | undefined>
    readonly densities: import("@angular/core/types/core.js").InputSignal<number[] | undefined>
    readonly format: import("@angular/core/types/core.js").InputSignal<ImageFormat[] | ImageFormat | undefined>
    readonly legacyFormat: import("@angular/core/types/core.js").InputSignal<ImageFormat | undefined>
    readonly quality: import("@angular/core/types/core.js").InputSignalWithTransform<number | undefined, unknown>
    readonly fit: import("@angular/core/types/core.js").InputSignal<ImageFit | undefined>
    readonly modifiers: import("@angular/core/types/core.js").InputSignal<ImageModifiers | undefined>
    readonly provider: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly preset: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly loading: import("@angular/core/types/core.js").InputSignal<"eager" | "lazy" | undefined>
    readonly decoding: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly fetchpriority: import("@angular/core/types/core.js").InputSignal<"auto" | "high" | "low" | undefined>
    readonly preload: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly placeholder: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly placeholderClass: import("@angular/core/types/core.js").InputSignal<string | undefined>
    private readonly injector
    private readonly loaded
    private readonly element
    private readonly events
    protected readonly parts: import("@angular/core/types/_chrome_dev_tools_performance-chunk.js").Signal<
      import("./src/runtime/picture.ts").PictureParts
    >
    protected readonly shown: import("@angular/core/types/_chrome_dev_tools_performance-chunk.js").Signal<
      Record<string, string | null>
    >
    constructor()
    ngOnInit(): void
  }
  interface PictureParts {
    sources: {
      type: string
      srcset: string
      sizes?: string
    }[]
    img: Record<string, unknown>
  }
  type ProviderChoiceIn<R> =
    | {
        provider?: undefined
        modifiers?: ImageModifiers
      }
    | ([keyof R] extends [never]
        ? {
            provider: string
            modifiers?: ImageModifiers
          }
        : {
            [P in keyof R & string]: {
              provider: P
              modifiers?: ModifiersIn<R, P>
            }
          }[keyof R & string])
  type SizesInput = string | Readonly<Record<string, string | number>>
  export const getImage: ImageApi["getImage"]
  export const getMeta: ImageApi["getMeta"]
  export const getSizes: ImageApi["getSizes"]
}
