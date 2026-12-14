import type { ImageOptions } from "./types.ts"

export { default } from "./module.ts"
export type { ImageMeta } from "hamur"
export type {
  ImageFit,
  ImageFormat,
  ImageModifiers,
  ImageModifiersOf,
  ImageOptions,
  ImageProvider,
  ImageProviderContext,
  ImageSizes,
  HamurImagePreset,
  HamurImagePresets,
  HamurImageProvider,
  HamurImageProviders,
} from "./types.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    image?: ImageOptions
  }
}
