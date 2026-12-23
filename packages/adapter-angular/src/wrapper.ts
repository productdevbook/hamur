import {
  ApplicationRef,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  Injector,
  afterNextRender,
  createComponent,
  inject,
  type ComponentRef,
  type Type,
} from "@angular/core"
import {
  fetchServerComponent,
  headOf,
  serverComponentAttributes,
  serverComponentProps,
  setServerHTML,
  takeServerHTML,
} from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import { HAMUR_IDS, injectId } from "./client-parts.ts"
import { HAMUR_APP, required } from "./context.ts"

/** The state of one wrapper instance: the input values Angular wrote, and what to do when one changes. Its fields start with `$`, so no input of the real component shares a name. */
interface Instance {
  readonly $values: Record<string, unknown>
  readonly $host: HTMLElement
  readonly $changed: Set<(name: string) => void>
}

/** Runs in the constructor, an injection context; what it returns runs once the inputs of the first binding are set (`ngOnInit`). */
type Behaviour = (instance: Instance) => (() => void) | void

/** What a generated wrapper component calls: its inputs as they change, and once the first ones are set. */
export interface Controller {
  set(name: string, value: unknown): void
  init(): void
}

/**
 * The behaviour of a generated wrapper: a component the app's program compiled with the selector and the inputs of the
 * real one and no template, so its own view has no nodes and what the behaviour adds below its host is its own.
 * The wrapper creates it in a field initializer, an injection context.
 */
function controller(behaviour: Behaviour): Controller {
  const instance: Instance = {
    $values: {},
    $host: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    $changed: new Set(),
  }
  const init = behaviour(instance)
  return {
    set(name, value) {
      instance.$values[name] = value
      for (const listener of [...instance.$changed]) listener(name)
    },
    init() {
      if (typeof init === "function") init()
    },
  }
}

type Loaded = Type<unknown> | { default: Type<unknown> }

const nothing: Behaviour = () => {}

/** The server side of a client-only component renders nothing. */
export function clientComponentOnServer(): Controller {
  return controller(nothing)
}

/**
 * The client side of a client-only component: nothing in the hydration render, the file's chunk created inside the host once
 * the first render is done, and at once after a client navigation. Its inputs are the real component's, set as they change.
 */
export function clientComponentOnClient(load: () => Promise<Loaded>): Controller {
  return controller((instance) => {
    const environment = inject(EnvironmentInjector)
    const injector = inject(Injector)
    const appRef = inject(ApplicationRef)
    let ref: ComponentRef<unknown> | undefined
    let destroyed = false
    instance.$changed.add((name) => ref?.setInput(name, instance.$values[name]))
    inject(DestroyRef).onDestroy(() => {
      destroyed = true
      ref?.destroy()
    })
    afterNextRender(() => {
      void load().then((loaded) => {
        if (destroyed) return
        const type = "default" in loaded ? loaded.default : loaded
        ref = createComponent(type, { environmentInjector: environment, elementInjector: injector })
        for (const [name, value] of Object.entries(instance.$values)) ref.setInput(name, value)
        appRef.attachView(ref.hostView)
        instance.$host.appendChild(ref.location.nativeElement)
      })
    })
  })
}

/** The server side of a server-only component: the component itself inside `hamur-component`, its props checked as the client sends them. */
export function serverComponentOnServer(name: string, component: Type<unknown>): Controller {
  return controller((instance) => {
    const uid = injectId()
    const document = inject(DOCUMENT)
    const environment = inject(EnvironmentInjector)
    const parent = inject(Injector)
    const appRef = inject(ApplicationRef)
    let ref: ComponentRef<unknown> | undefined
    inject(DestroyRef).onDestroy(() => ref?.destroy())
    return () => {
      serverComponentProps(name, { ...instance.$values })
      const element = document.createElement("hamur-component")
      element.setAttribute("name", name)
      element.setAttribute("uid", uid)
      for (const [key, value] of Object.entries(serverComponentAttributes(name))) element.setAttribute(key, value)
      const injector = Injector.create({
        providers: [{ provide: HAMUR_IDS, useValue: { next: 0, prefix: `${uid}-` } }],
        parent,
      })
      ref = createComponent(component, { environmentInjector: environment, elementInjector: injector })
      for (const [key, value] of Object.entries(instance.$values)) ref.setInput(key, value)
      appRef.attachView(ref.hostView)
      element.appendChild(ref.location.nativeElement)
      instance.$host.appendChild(element)
    }
  })
}

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponentOnClient(name: string): Controller {
  return controller((instance) => {
    const app = required(HAMUR_APP, "serverComponent")
    const uid = injectId()
    const document = inject(DOCUMENT)
    const textOf = () => serverComponentProps(name, { ...instance.$values })
    let controller: AbortController | undefined
    let head: { dispose(): void } | undefined
    let requested: string | undefined
    let mounted = false
    const initial = takeServerHTML(app, uid, name)
    let element = instance.$host.querySelector<HTMLElement>(`:scope > hamur-component[uid="${uid}"]`)
    if (!element) {
      element = document.createElement("hamur-component")
      element.setAttribute("name", name)
      element.setAttribute("uid", uid)
      for (const [key, value] of Object.entries(serverComponentAttributes(name))) element.setAttribute(key, value)
      if (initial !== undefined) setServerHTML(element, initial)
      instance.$host.appendChild(element)
    }
    const shown = element
    const sync = () => {
      const text = textOf()
      if (text === requested) return
      requested = text
      controller?.abort()
      const current = (controller = new AbortController())
      fetchServerComponent(app, name, text, current.signal)
        .then((view: ServerComponentView) => {
          if (current.signal.aborted) return
          head?.dispose()
          head = view.head ? headOf(app).push(view.head) : undefined
          setServerHTML(shown, view.html)
          headOf(app).apply()
        })
        .catch((error: unknown) => {
          if (current.signal.aborted) return
          queueMicrotask(() => {
            throw error
          })
        })
    }
    afterNextRender(() => {
      mounted = true
      requested = initial === undefined ? undefined : textOf()
      sync()
    })
    instance.$changed.add(() => {
      if (mounted) queueMicrotask(sync)
    })
    inject(DestroyRef).onDestroy(() => {
      controller?.abort()
      head?.dispose()
    })
  })
}
