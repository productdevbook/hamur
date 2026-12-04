import { isServerFunction } from "../../packages/hamur/src/runtime/function.ts"
import {
  defineHandler,
  type HandlerContext,
  type WebSocketHooks,
  type WebSocketOptions,
} from "../../packages/hamur/src/server/index.ts"
import { runHandler, toEventHandler } from "../../packages/hamur/src/server/handler.ts"
import type { HamurServer } from "../../packages/hamur/src/server/plugin.ts"
import type { LazyServerRoute } from "../../packages/hamur/src/server/routes.ts"

interface RawRoute {
  name: string
  path: string
  method?: string
  websocket?: true
  handler: () => Promise<{ default?: unknown }>
}

/** A socket handler for a test's route list. */
export const socket = (hooks: WebSocketHooks = {}, options: WebSocketOptions = {}) =>
  defineHandler({ route: "/socket", websocket: { ...hooks, ...options } })

/** `createAppHandler`'s `serverRoutes` for a test that gives each route a function of the event: a raw handler's record, as the build writes one. */
export function rawRoutes(routes: RawRoute[]): LazyServerRoute[] {
  return routes.map(({ name, path, method, websocket, handler }) => {
    const raw = defineHandler({
      raw: true,
      handler: async (_: unknown, { event }: HandlerContext) =>
        runHandler(toEventHandler((await handler()).default, path), event),
    })
    const load = async () => {
      const { default: given } = await handler()
      return { default: isServerFunction(given) ? given : raw }
    }
    return {
      name,
      path,
      ...(method ? { method } : {}),
      fn: { id: name, name, file: `${name}.ts`, export: "default", raw: true, ...(websocket ? { websocket } : {}) },
      handler: load,
    }
  })
}

interface LazyPlugin {
  name?: string
  load: () => Promise<{ default: (server: HamurServer) => unknown }>
}

/** `createAppHandler`'s `serverRoot` for a test that gives plugins as modules: a door's `plugins` list. */
export function rootPlugins(plugins: LazyPlugin[]) {
  return [
    {
      door: "server/index.ts",
      server: {
        plugins: plugins.map(
          ({ load }) =>
            async (server: HamurServer) =>
              void (await (await load()).default(server)),
        ),
      },
    },
  ] as never[]
}
