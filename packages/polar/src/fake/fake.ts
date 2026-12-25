import type { HamurEvent, Logger } from "hamur/server"
import { createActions } from "./actions.ts"
import { createApi } from "./api.ts"
import { createBodies } from "./bodies.ts"
import { createCatalog, type CatalogOptions } from "./catalog.ts"
import { createControl } from "./control.ts"
import { createStore, sharedOf } from "./data.ts"
import { createPages } from "./pages.ts"
import { createTab } from "./tab.ts"
import { createDelivery } from "./webhooks.ts"

export interface FakeOptions extends CatalogOptions {
  /** The JSON file that holds what the fake knows. */
  file: string
  baseURL: string
  /** The origin the app is reached at. */
  origin(): string
  /** Posts a webhook to the app's webhook step and gives the status it answered. */
  post(headers: Record<string, string>, body: string): Promise<number>
  /** Lets `work` go on after the answer. */
  after(work: Promise<void>): void
  log(): Logger
  now(): number
}

export type Fake = ReturnType<typeof createFake>

/** Polar's side of the module, played in process: its API, its checkout and portal, its webhooks, and the hand of `fakePolar`. */
export function createFake({ file, baseURL, origin, post, after, log, now, products, meters }: FakeOptions) {
  const base = `${baseURL.replace(/\/+$/, "")}/_hamur/polar`
  const pathOf = (kind: "checkout" | "portal" | "invoice" | "download", key: string) => `${base}/fake/${kind}/${key}`
  const shared = sharedOf(file)
  const store = createStore(file, now)
  const catalog = createCatalog({ products, meters })
  const bodies = createBodies(catalog, (kind, key) => origin() + pathOf(kind, key))
  const actions = createActions(catalog, bodies)
  const delivery = createDelivery({ store, shared, post, log, now })
  const api = createApi({ store, catalog, bodies, actions, webhookUrl: () => `${origin()}${base}/webhook`, now })
  const pages = createPages({ store, catalog, bodies, actions, pathOf, deliver: delivery.deliver })

  return {
    secret: () => shared.secret,
    control: createControl({ store, catalog, actions, delivery }),
    tab: createTab({ store, actions, delivery }),

    /** Polar's answer to a call of its API; the webhooks of a change follow it, as Polar's do. */
    async answer(request: Request): Promise<Response | undefined> {
      const response = await api(request)
      if (request.method !== "GET") after(delivery.deliver().catch((error: Error) => log().error(error.message)))
      return response
    },

    page: (event: HamurEvent, kind: "checkout" | "portal" | "invoice" | "download", key: string): Promise<Response> =>
      pages[kind](event, key),
  }
}
