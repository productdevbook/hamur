import { $, component$, useContextProvider, useOnDocument, useServerData, useStore } from "@qwik.dev/core"
import { _getDomContainer, _waitUntilRendered } from "@qwik.dev/core/internal"
import type { ClientContext, RenderContext } from "hamur/adapter"
import { HAMUR_QWIK } from "./context.ts"
import { Level } from "./outlet.tsx"
import {
  NAVIGATION_EVENT,
  type NavigationDetail,
  UPDATE_EVENT,
  type UpdateDetail,
  inRoot,
  storeOf,
  storeValue,
} from "./store.ts"

/** The app's root: the store of the tree, the route, the data and the navigation state, and the first level of the tree. */
export const HamurQwikApp = component$(() => {
  const ctx = useServerData<RenderContext | ClientContext>("hamur")
  if (!ctx) throw new Error("@hamur/adapter-qwik: HamurQwikApp renders only through the adapter's render or mount")
  const store = useStore(storeOf(ctx))
  useContextProvider(HAMUR_QWIK, store)
  useOnDocument(
    UPDATE_EVENT,
    $(async (event: Event, element: Element) => {
      const { ctx, done } = (event as CustomEvent<UpdateDetail>).detail
      if (!inRoot(ctx.root, element)) return
      try {
        Object.assign(store, storeValue(ctx))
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
      if (inRoot(root, element)) store.navigation = navigation
    }),
  )
  return <Level index={0} />
})
