import { $, component$, useContextProvider, useOnDocument, useServerData, useStore } from "@qwik.dev/core"
import { _getDomContainer, _waitUntilRendered } from "@qwik.dev/core/internal"
import type { ClientContext, RenderContext } from "hamur/adapter"
import { HAMUR_QWIK, HAMUR_ROUTER } from "./context.ts"
import { Level } from "./outlet.tsx"
import { routerValue } from "./router-api.tsx"
import {
  NAVIGATION_EVENT,
  type NavigationDetail,
  UPDATE_EVENT,
  type UpdateDetail,
  inRoot,
  keepSlotRoutes,
  storeOf,
  storeValue,
  writeInto,
} from "./store.ts"

/** The app's root: the store of the tree, the route, the data and the navigation state, and the first level of the tree. */
export const HamurQwikApp = component$(() => {
  const ctx = useServerData<RenderContext | ClientContext>("hamur")
  if (!ctx) throw new Error("@hamur/adapter-qwik: HamurQwikApp renders only through the adapter's render or mount")
  const store = useStore(storeOf(ctx))
  const router = useStore(routerValue(store.navigation.revalidation))
  useContextProvider(HAMUR_QWIK, store)
  useContextProvider(HAMUR_ROUTER, router)
  useOnDocument(
    UPDATE_EVENT,
    $(async (event: Event, element: Element) => {
      const { ctx, done } = (event as CustomEvent<UpdateDetail>).detail
      if (!inRoot(ctx.root, element)) return
      try {
        const { route, link, ...rest } = storeValue(ctx)
        keepSlotRoutes(store.tree, rest.tree)
        Object.assign(store, rest)
        writeInto(store.route, route)
        writeInto(store.link, link)
        await _waitUntilRendered(_getDomContainer(ctx.root.querySelector("hamur-app") ?? ctx.root))
        done()
      } catch (error) {
        done(error)
      }
    }),
  )
  useOnDocument(
    NAVIGATION_EVENT,
    $((event: Event, element: Element) => {
      const { root, navigation } = (event as CustomEvent<NavigationDetail>).detail
      if (!inRoot(root, element)) return
      writeInto(store.navigation, navigation)
      router.revalidation = navigation.revalidation ?? "idle"
    }),
  )
  return <Level index={0} path={[]} />
})
