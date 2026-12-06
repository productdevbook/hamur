import {
  $,
  _getDomContainer,
  _waitUntilRendered,
  type Component,
  component$,
  useContextProvider,
  useOnDocument,
  useStore,
} from "@qwik.dev/core"
import { HAMUR_QWIK } from "./context.ts"

interface UpdateDetail {
  ctx: { tree: Component[]; path: string }
  done(result: { path: string; inDom: string | null }): void
}

export default component$((props: { tree: Component[]; path: string }) => {
  const store = useStore({ tree: props.tree, path: props.path })
  useContextProvider(HAMUR_QWIK, store)
  useOnDocument(
    "hamur-update",
    $(async (event: Event) => {
      const { ctx, done } = (event as CustomEvent<UpdateDetail>).detail
      store.tree = ctx.tree
      store.path = ctx.path
      await _waitUntilRendered(_getDomContainer(document.querySelector("hamur-app")!))
      done({ path: store.path, inDom: document.querySelector("[data-page]")?.getAttribute("data-page") ?? null })
    }),
  )
  const First = store.tree[0]
  return First ? <First /> : null
})
