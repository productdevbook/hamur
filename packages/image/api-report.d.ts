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

// @hamur/image/diagnostics
declare module "@hamur/image/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6001: {
      readonly title: "An image option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6002: {
      readonly title: "image.sources.blob is set without @hamur/blob"
      readonly message: "image.sources.blob needs blob() in use"
      readonly cause: "`image.sources.blob` is set and `blob()` is not in `use`."
      readonly fix: "Install `@hamur/blob` and add `blob()` to `use`."
    }
    readonly HAMUR_E6003: {
      readonly title: "An image.prerender source is not found"
      readonly message: "image: image.prerender {entry}: source {entry} not found"
      readonly cause: "A source listed in `image.prerender` is not found."
      readonly fix: "Fix the source, or add the file."
    }
    readonly HAMUR_E6004: {
      readonly title: "A prerendered image variant fails to build"
      readonly message: "image: {url} (in {where}): {cause}"
      readonly cause: "A prerendered image variant failed to build. The message gives the failure."
      readonly fix: "Fix the source image or the option the message names."
    }
    readonly HAMUR_W6005: {
      readonly title: "image.sources.blob is set on a preset that transforms at build"
      readonly message: "image.sources.blob needs run-time transforms; the {preset} preset transforms at build, so blob sources are served untransformed"
      readonly cause: "`image.sources.blob` is set on a preset that transforms images at build, so blob sources are served untransformed."
      readonly fix: "Use a preset that transforms at run time, or remove the source."
    }
    readonly HAMUR_W6006: {
      readonly title: 'image.format "avif" is set with the hamur provider'
      readonly message: 'the hamur provider makes no AVIF; image.format "avif" is used by the other providers only'
      readonly cause: '`image.format: "avif"` is set with the `hamur` provider, which makes no AVIF.'
      readonly fix: "Use another provider, or another format."
    }
    readonly HAMUR_W6007: {
      readonly title: "A file in an image source directory is not an image source"
      readonly message: "{key} is not an image source: {reason}"
      readonly cause: "A file in an image source folder cannot be used as an image source."
      readonly fix: "Rename it, as the message says, or move it out of the folder."
    }
    readonly HAMUR_E6008: {
      readonly title: "An image under an access rule would be public once optimized"
      readonly message: 'Route rule {pattern} {key} does not protect the variants of {source} (in {where}), which are public files; use the "none" provider for this image'
      readonly cause: "An image has a `basicAuth` or `ipRestriction` route rule, and this preset serves its optimized form where the rule does not run."
      readonly fix: "Use the `none` provider for the image, or a preset that transforms at run time."
    }
    readonly HAMUR_E6009: {
      readonly title: "An image under an access rule is read by the platform's image service"
      readonly message: 'Route rule {pattern} {key} does not protect {path}, which the {service} image service reads itself; move the image out of public/ or set image.provider to "none"'
      readonly cause: "An image in `public/` has a `basicAuth` or `ipRestriction` route rule, and the image service of this platform reads it from the public files, where the rule does not run."
      readonly fix: 'Move the image out of `public/`, or set `image.provider` to `"none"`.'
    }
    readonly HAMUR_E6010: {
      readonly title: "An image modifier is not an integer in range"
      readonly message: "image: {key} must be an integer from 1 to {max} (got {value})"
      readonly cause: "A modifier of the `hamur` image provider (`width`, `height`, `quality`) is not an integer in its range."
      readonly fix: "Use an integer in the range."
    }
    readonly HAMUR_E6011: {
      readonly title: "A local image source starts with a reserved segment"
      readonly message: 'image: the local source "/{path}" starts with a reserved segment'
      readonly cause: "A local image path starts with `_http/` or `_https/`, which the `hamur` provider keeps for remote sources."
      readonly fix: "Rename the folder."
    }
    readonly HAMUR_E6012: {
      readonly title: "The hamur provider does not make a format"
      readonly message: "image: the hamur provider does not make {format}"
      readonly cause: "A modifier asks the `hamur` provider for an image format it cannot encode."
      readonly fix: "Ask for `webp`, `avif`, `jpeg` or `png`."
    }
    readonly HAMUR_E6013: {
      readonly title: "A height or fit has no width"
      readonly message: "image: the hamur provider resizes by width; {what} needs width"
      readonly cause: "The `hamur` provider resizes by width, and a `height` or `fit` was given without one."
      readonly fix: "Add `width`."
    }
    readonly HAMUR_E6014: {
      readonly title: "An image rotation is not 90, 180 or 270"
      readonly message: "image: rotate must be 90, 180 or 270 (got {value})"
      readonly cause: "The `rotate` modifier has another value."
      readonly fix: "Use 90, 180 or 270."
    }
    readonly HAMUR_E6015: {
      readonly title: "An image provider option is missing"
      readonly message: "image.providers.{provider}.options.{key} is required"
      readonly cause: "A provider of `image.providers` needs an option that is not set."
      readonly fix: "Set the option."
    }
    readonly HAMUR_E6016: {
      readonly title: "An image source leaves its alias target"
      readonly message: "image: {src} leaves its alias target"
      readonly cause: "An image source under an alias of `image.domains` climbs out of the alias's target with `..`."
      readonly fix: "Write a path inside the target."
    }
    readonly HAMUR_E6017: {
      readonly title: "An image preset is not configured"
      readonly message: 'image: no preset named "{name}" (configured: {configured})'
      readonly cause: "An image names a preset that `image.presets` does not define."
      readonly fix: "Use a configured preset, or add it to `image.presets`."
    }
    readonly HAMUR_E6018: {
      readonly title: "An image provider is not configured"
      readonly message: 'image: no provider named "{name}" (configured: {configured})'
      readonly cause: "An image names a provider that `image.providers` does not define."
      readonly fix: "Use a configured provider, or add it to `image.providers`."
    }
    readonly HAMUR_E6019: {
      readonly title: "An image provider has no getImage"
      readonly message: 'image provider "{name}"{file} has no getImage'
      readonly cause: "A custom image provider does not export `getImage`."
      readonly fix: "Export a `getImage` function from the provider file."
    }
    readonly HAMUR_E6020: {
      readonly title: "An image provider does not support a modifier"
      readonly message: 'image provider "{name}" does not support {key}'
      readonly cause: "A modifier is given that the provider does not take."
      readonly fix: "Remove the modifier, or use a provider that supports it."
    }
    readonly HAMUR_E6021: {
      readonly title: "Img has no src"
      readonly message: "image: <Img> needs a src, a string or an ImageMeta"
      readonly cause: "`<Img>` is rendered without a `src`, or with a `src` that is not a string or an `ImageMeta`."
      readonly fix: "Pass a string or an imported image."
    }
    readonly HAMUR_E6022: {
      readonly title: "An Img size is not a number of pixels"
      readonly message: "image: {label} {name} {value} must be a number of pixels"
      readonly cause: "The `width` or `height` of `<Img>` is not a positive number of pixels."
      readonly fix: "Pass a positive number or a numeric string."
    }
    readonly HAMUR_E6023: {
      readonly title: "An image sizes list is not valid"
      readonly message: "image: sizes {sizes}{problem}"
      readonly cause: "The `sizes` of an image names something other than `<n>vw`, `<n>px` or `<n>` per screen, uses an unknown screen, or repeats one."
      readonly fix: "Write `[<screen>:]<size>` entries with screens of `image.screens`."
    }
    readonly HAMUR_W6024: {
      readonly title: "An image quality is set from an expression on a Vercel build"
      readonly message: "{file} sets the quality of an image from an expression; Vercel refuses a quality that is not in images.qualities, so name it in image.presets, image.quality or vercel.config.images.qualities"
      readonly cause: "An `Img` or `Picture` takes its `quality` from an expression the build cannot read, so the quality is not in the `images.qualities` of the Vercel config and Vercel refuses the request."
      readonly fix: "Write the quality as a number, or give it to a preset, to `image.quality` or to `vercel.config.images.qualities`."
    }
    readonly HAMUR_E6025: {
      readonly title: "An image option has an invalid value (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6026: {
      readonly title: "An image option has an invalid value (path that does not exist)"
      readonly message: "{subject} {value} does not exist"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6027: {
      readonly title: "An image option has an invalid value (unknown key)"
      readonly message: "{subject} has no {name} (it takes: {allowed})"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6028: {
      readonly title: "An image option has an invalid value (image.screens key … must match /^[a-z0-9]+$/i)"
      readonly message: "image.screens key {name} must match /^[a-z0-9]+$/i"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6029: {
      readonly title: "An image option has an invalid value (… must list at least one density)"
      readonly message: "{at} must list at least one density"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6030: {
      readonly title: "An image option has an invalid value (image.format must list at least one format)"
      readonly message: "image.format must list at least one format"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6031: {
      readonly title: "An image option has an invalid value (image.domains[…] … allows every host; name the hosts)"
      readonly message: "image.domains[{i}] {pattern} allows every host; name the hosts"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6032: {
      readonly title: 'An image option has an invalid value (image.alias key … must start with "/")'
      readonly message: 'image.alias key {key} must start with "/"'
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6033: {
      readonly title: "An image option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6034: {
      readonly title: "An image option has an invalid value (image.alias[…] … must not hold a query string, a fragment or credentials)"
      readonly message: "image.alias[{key}] {target} must not hold a query string, a fragment or credentials"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6035: {
      readonly title: "An image option has an invalid value (….options.… would be sent to every browser; signed URLs are not supported)"
      readonly message: "{at}.options.{name} would be sent to every browser; signed URLs are not supported"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6036: {
      readonly title: "An image option has an invalid value (….…)"
      readonly message: "{at}.sizes is not valid: {cause}"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6037: {
      readonly title: 'An image option has an invalid value (image.sources.blob.prefix … must start and end with "/")'
      readonly message: 'image.sources.blob.prefix {prefix} must start and end with "/"'
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6038: {
      readonly title: 'An image option has an invalid value (image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/")'
      readonly message: 'image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/"'
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6039: {
      readonly title: "An image option has an invalid value (image.sources.blob.prefix … is below /_hamur/, where Hamur serves its own files)"
      readonly message: "image.sources.blob.prefix {prefix} is below /_hamur/, where Hamur serves its own files"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6040: {
      readonly title: 'An image option has an invalid value (image.endpoint.path … must start and end with "/" and hold only path segments)'
      readonly message: 'image.endpoint.path {path} must start and end with "/" and hold only path segments'
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6041: {
      readonly title: "An image option has an invalid value (image.endpoint.path … is below /_hamur/, where Hamur serves its own files)"
      readonly message: "image.endpoint.path {path} is below /_hamur/, where Hamur serves its own files"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6042: {
      readonly title: 'An image option has an invalid value (image.prerender[…] … must start with "/")'
      readonly message: 'image.prerender[{i}] {path} must start with "/"'
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6043: {
      readonly title: "An image option has an invalid value (provider is required)"
      readonly message: "{at}.provider is required: {key} is not a built-in provider"
      readonly cause: "An `image` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6044: {
      readonly title: "A prerendered image URL has a query string"
      readonly message: "image: {url} (in {where}) has a query string, which a file cannot carry; use a provider for this source"
      readonly cause: "A prerendered image has a query string, which a file cannot carry."
      readonly fix: "Use a provider for this source, or drop the query string."
    }
    readonly HAMUR_E6045: {
      readonly title: "Two image blob stores have overlapping prefixes"
      readonly message: "image: {first} of {by} and {second} of {other} overlap; give each blob store its own prefix"
      readonly cause: "A `src` below both prefixes would be a key of two blob stores: of two modules that called `addImageBlobStore`, or of one and of the app's `image.sources.blob.prefix`."
      readonly fix: "Change `image.sources.blob.prefix`, or the option of a module that names its prefix, so that neither is below the other."
    }
    readonly HAMUR_E6046: {
      readonly title: "addImageBlobStore takes a file path"
      readonly message: "addImageBlobStore takes an absolute .ts, .js or .mjs path (got {shown})"
      readonly cause: "`addImageBlobStore` was called with something other than the absolute path of a `.ts`, `.js` or `.mjs` file."
      readonly fix: 'Pass the path through `createResolver(import.meta.url).resolve("./store.ts")`.'
    }
    readonly HAMUR_E6047: {
      readonly title: "addImageBlobStore takes a prefix"
      readonly message: 'addImageBlobStore takes a prefix that starts and ends with "/" and is not below "/_http/" or "/_https/" (got {shown})'
      readonly cause: "`addImageBlobStore` was called without the path below which a `src` is a key of the store, or with one that the endpoint keeps for remote sources."
      readonly fix: 'Pass a path such as `"/files/"` as the second argument.'
    }
  }
}
