import { expect, test } from "bun:test"
import type { HamurConfig, HamurModuleOptions } from "hamur"
import type { HamurContext, HamurModule } from "hamur/kit"
import type { StandardSchemaV1 } from "hamur/server"

type Options = Record<string, any>

interface ModuleUse<In extends Options = Options> {
  readonly "~use": CallableModule<In, any> | ConfigModule
  readonly options: Partial<In>
}

interface ModuleDefinition<In extends Options, Out extends Options> {
  meta?: HamurModule["meta"]
  defaults?: Partial<In>
  schema?: StandardSchemaV1<In, Out>
  hooks?: HamurModule["hooks"]
  use?: ModuleUse<any>[]
  setup?(options: Out, hamur: HamurContext): void | Promise<void>
}

interface CallableModule<In extends Options, Out extends Options = In> extends ModuleDefinition<In, Out> {
  (options?: Partial<In>): ModuleUse<In>
}

interface ConfigContext {
  mode: string
  command: string | undefined
  dev: boolean
  test: boolean
}

type Dropped = keyof HamurModuleOptions | "modules" | "extends" | "$development" | "$production" | "$test" | "$env"
type Config = Omit<HamurConfig, Dropped> & { use?: ModuleUse<any>[] }

interface ConfigModule {
  (): ModuleUse<Record<string, never>>
}

interface VitePlugin {
  name: string
}

declare function defineModule2<In extends Options, Out extends Options>(
  definition: ModuleDefinition<In, Out> & { schema: StandardSchemaV1<In, Out> },
): CallableModule<In, Out>
declare function defineModule2<T extends Options = Options>(definition: ModuleDefinition<T, T>): CallableModule<T>

declare function defineConfig2(config: (context: ConfigContext) => Config): ConfigModule
declare function defineConfig2(config: Config): ConfigModule

declare function fromVite2(plugin: VitePlugin | VitePlugin[]): ModuleUse

type Equal<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false
declare function same<A, B>(proof: Equal<A, B>): void

declare const atSchema: StandardSchemaV1<{ at: string }, { at: Date }>

// Types only: tsc checks these calls; the test below never runs them.
function typeChecks() {
  const sitemap = defineModule2<{ hostname: string; exclude: string[] }>({
    meta: { name: "sitemap" },
    defaults: { exclude: [] },
    setup(options) {
      same<typeof options, { hostname: string; exclude: string[] }>(true)
    },
  })
  // @ts-expect-error hostname is a string
  sitemap({ hostname: 1 })
  sitemap({ exclude: ["/a"] })
  sitemap()

  // @ts-expect-error a module in use is called, even with no options
  defineConfig2({ use: [sitemap] })
  // @ts-expect-error a string names no module
  defineConfig2({ use: ["./x"] })
  defineConfig2({ use: [sitemap()] })

  const stamp = defineModule2({
    meta: { name: "stamp" },
    schema: atSchema,
    setup(options) {
      same<typeof options.at, Date>(true)
    },
  })
  stamp({ at: "2026" })
  // @ts-expect-error the call takes the schema's input, where at is a string
  stamp({ at: new Date() })

  const layerC = defineConfig2({
    use: [sitemap({ exclude: ["/admin/**"] })],
    routeRules: { "/admin/**": { cache: { maxAge: 5 } } },
  })
  const layerB = defineConfig2(({ mode, dev, test }) => ({
    use: [layerC()],
    app: { head: { title: test ? "Test" : dev ? `Dev ${mode}` : "Shop" } },
  }))
  const app = defineConfig2(({ mode, command }) => {
    same<typeof command, string | undefined>(true)
    const hostname = mode === "staging" ? "https://staging.example.com" : "https://example.com"
    return { use: [layerB(), sitemap({ hostname })] }
  })
  // @ts-expect-error a config takes no options
  layerB({})
  // @ts-expect-error a layer in use is called like a module
  defineConfig2(() => ({ use: [layerC] }))
  // @ts-expect-error hostname is a string inside a layer's function too
  defineConfig2(({ dev }) => ({ use: [sitemap({ hostname: dev })] }))

  // @ts-expect-error a module's options go to its call, not to a top-level key
  defineConfig2({ use: [sitemap()], sitemap: {} })
  defineConfig2({ use: [sitemap()], app: { head: { title: "Shop" } }, routeRules: { "/": { cache: { maxAge: 5 } } } })
  // Not an error: TypeScript checks excess keys of an object literal, not of what a function returns.
  defineConfig2(() => ({ use: [sitemap()], sitemap: {} }))

  defineConfig2({ use: [fromVite2({ name: "mdx" })] })

  return { app, stamp }
}

test("the prototype of a config built from called modules is checked by tsc", () => {
  expect(typeof typeChecks).toBe("function")
})
