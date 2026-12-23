import { defineComponent, h, inject, onBeforeUnmount, onMounted, onUpdated, shallowRef, useId } from "vue"
import type { Component } from "vue"
import {
  fetchServerComponent,
  serverComponentAttributes,
  serverComponentProps,
  takeServerHTML,
  wholeApp,
} from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { AppKey } from "../keys.ts"

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): Component {
  return defineComponent({
    name: `${name}.server`,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const app = wholeApp(inject(AppKey)!)
      const uid = useId()
      const textOf = () => serverComponentProps(name, { ...attrs }, slots.default !== undefined)
      const initial = takeServerHTML(app, uid, name)
      const view = shallowRef<ServerComponentView>({ html: initial ?? "" })
      const failed = shallowRef<{ error: unknown }>()
      let requested = initial === undefined ? undefined : textOf()
      let controller: AbortController | undefined
      let head: HeadEntry | undefined
      const sync = () => {
        const text = textOf()
        if (text === requested) return
        requested = text
        controller?.abort()
        const current = (controller = new AbortController())
        fetchServerComponent(app, name, text, current.signal)
          .then((next) => {
            if (current.signal.aborted) return
            head?.dispose()
            head = next.head ? app.head.push(next.head) : undefined
            view.value = next
          })
          .catch((error: unknown) => {
            if (!current.signal.aborted) failed.value = { error }
          })
      }
      onMounted(sync)
      onUpdated(sync)
      onBeforeUnmount(() => {
        controller?.abort()
        head?.dispose()
      })
      return () => {
        if (failed.value) throw failed.value.error
        textOf()
        return h("hamur-component", {
          name,
          uid,
          ...serverComponentAttributes(name),
          innerHTML: view.value.html as string,
        })
      }
    },
  })
}

export { clientComponent } from "../client-component.ts"
