import type { HamurLoaders, HamurPublicRuntimeConfig, HamurRuntimeConfig, LoaderData } from "hamur/app"

export type PostData = LoaderData<"blog-slug">
export type Loaders = keyof HamurLoaders
export type Public = HamurPublicRuntimeConfig
export type Private = HamurRuntimeConfig
