import type { BunPlugin } from "bun"
import type { TrailingSlash } from "../shared/url.ts"
import type { APP_CONFIG, BUILD_CONFIG, SERVER_CONFIG } from "./schema.ts"
import type {
  HamurConfig,
  HamurModuleOptions,
  RequestLogConfig,
  ResolvedConfig,
  ResolvedCsp,
  SourcemapMode,
  SourcemapSides,
} from "./types.ts"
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
  Expect<Equal<keyof NonNullable<HamurConfig["build"]>, keyof typeof BUILD_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["build"], keyof typeof BUILD_CONFIG>>,
  Expect<
    Equal<Pick<NonNullable<HamurConfig["build"]>, "clientBundle">, { clientBundle?: "split" | "single" | "inline" }>
  >,
  Expect<Equal<Pick<NonNullable<HamurConfig["build"]>, "sourcemap">, { sourcemap?: SourcemapMode | SourcemapSides }>>,
  Expect<Equal<Pick<ResolvedConfig["build"], "bytecode">, { bytecode?: boolean }>>,
  Expect<Equal<ResolvedConfig["build"]["sri"], "sha256" | "sha384" | "sha512" | false>>,
  Expect<Equal<ResolvedConfig["build"]["worker"], { plugins: BunPlugin[] }>>,
  Expect<Equal<keyof NonNullable<HamurConfig["server"]>, keyof typeof SERVER_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["server"], keyof typeof SERVER_CONFIG>>,
  Expect<Equal<Pick<NonNullable<HamurConfig["server"]>, "logFormat">, { logFormat?: "json" | "pretty" | false }>>,
  Expect<Equal<Pick<ResolvedConfig["server"], "unix">, { unix?: string }>>,
  Expect<Equal<ResolvedConfig["server"]["requestLog"], false | Required<RequestLogConfig>>>,
  Expect<Equal<ResolvedConfig["server"]["csp"], false | ResolvedCsp>>,
]

// @ts-expect-error the app section declares no such key
export const misspelled: HamurConfig = { app: { trailingSlah: "always" } }

// @ts-expect-error not a value of app.trailingSlash
export const unknownValue: HamurConfig = { app: { trailingSlash: "sometimes" } }

// @ts-expect-error the build section declares no such key
export const misspelledBuild: HamurConfig = { build: { minfy: false } }

// @ts-expect-error not a value of build.clientBundle
export const unknownBundle: HamurConfig = { build: { clientBundle: "double" } }

// @ts-expect-error the server section declares no such key
export const misspelledServer: HamurConfig = { server: { trustProxi: true } }

// @ts-expect-error not a value of server.logFormat
export const unknownFormat: HamurConfig = { server: { logFormat: "text" } }

// A duplicate declaration of an existing key merges only into an interface; a type alias fails as a duplicate identifier.
declare module "./types.ts" {
  interface BuildConfig {
    minify?: boolean
  }
}
