import {
  $,
  component$,
  untrack,
  useConstant,
  useContextProvider,
  useOnDocument,
  useServerData,
  useStore,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { _getDomContainer, _waitUntilRendered } from "@qwik.dev/core/internal"
import type { ClientContext, RenderContext } from "hamur/adapter"
import { rootCatch } from "./boundary.tsx"
import { HAMUR_QWIK, HAMUR_ROUTER, HAMUR_STATE } from "./context.ts"
import { Level } from "./outlet.tsx"
import { isScriptFree } from "./script-free.ts"
import { routerValue } from "./router-api.tsx"
import {
  NAVIGATION_EVENT,
  type NavigationDetail,
  UPDATE_EVENT,
  type UpdateDetail,
  inRoot,
  keepSlotRoutes,
  refreshLinks,
  storeOf,
  storeValue,
  writeInto,
} from "./store.ts"

/** The app's root: the store of the tree, the route, the data and the navigation state, and the first level of the tree inside the app's catch-all `Catch`. */
export const HamurQwikApp = component$(() => {
  const ctx = useServerData<RenderContext | ClientContext>("hamur")
  if (!ctx) throw new Error("@hamur/adapter-qwik: HamurQwikApp renders only through the adapter's render or mount")
  const store = useStore(storeOf(ctx))
  // Read once: the root renders only on the server or in `mount`, where `useServerData` has the context.
  const router = useStore(routerValue(untrack(() => store.navigation.revalidation)))
  useContextProvider(HAMUR_QWIK, store)
  useContextProvider(HAMUR_ROUTER, router)
  useContextProvider(
    HAMUR_STATE,
    useConstant(() => ({ state: new Map(), cookies: new Map() })),
  )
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
        refreshLinks(store)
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
  const level = <Level index={0} path={[]} />
  // An idle Catch still writes its q:cc and q:cf hosts, which a page with no script does not send.
  return isServer && isScriptFree(ctx) ? level : rootCatch(ctx, level)
})
