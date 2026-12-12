import type { TrailingSlash } from "../shared/url.ts"
import type { APP_CONFIG } from "./schema.ts"
import type { HamurConfig, HamurModuleOptions, ResolvedConfig } from "./types.ts"
import type { CONFIG_KEYS } from "./validate.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

export type DeclaredOnce = [
  Expect<Equal<keyof NonNullable<HamurConfig["app"]>, keyof typeof APP_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["app"], keyof typeof APP_CONFIG>>,
  Expect<Equal<Exclude<keyof HamurConfig, keyof HamurModuleOptions | `$${string}`>, (typeof CONFIG_KEYS)[number]>>,
  Expect<Equal<Pick<NonNullable<HamurConfig["app"]>, "trailingSlash">, { trailingSlash?: TrailingSlash }>>,
  Expect<Equal<ResolvedConfig["app"]["trailingSlash"], TrailingSlash>>,
  Expect<Equal<ResolvedConfig["app"]["origin"], string | undefined>>,
]

// @ts-expect-error the app section declares no such key
export const misspelled: HamurConfig = { app: { trailingSlah: "always" } }

// @ts-expect-error not a value of app.trailingSlash
export const unknownValue: HamurConfig = { app: { trailingSlash: "sometimes" } }
