import {
  createComponent,
  createContext,
  createEffect,
  createMemo,
  createRenderEffect,
  createRoot,
  createSignal,
  createUniqueId,
  flush,
  getOwner,
  isHydrating,
  merge,
  omit,
  onCleanup,
  onSettled,
  runWithOwner,
  untrack,
  useContext,
} from 'solid-js'
import type { Component } from 'solid-js'
import { assign, dynamic, getNextElement, insert, isServer, runHydrationEvents } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { parseStyleText, styleToString } from '@hamur/ui-core'
import { createInstance, optionKeys } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Instance,
  OptionsOf,
  PartResult,
  Primitive,
  PrimitiveHost,
  PrimitiveOptions,
  SlotName,
  SlotPropsOf,
  SlotRecord,
  SlotStateOf,
} from '@hamur/ui-core/primitive/index'
import {
  DISABLED_PRESS_TYPES,
  bindPart,
  capabilitySlots,
  isDefaultValue,
  isHeld,
  slotEventTypes as typesOf,
  targetsOf,
} from '@hamur/ui-dom/primitive/index'
import { textareaContent } from '@hamur/ui-dom/primitive/attributes'
import type { Unbind } from '@hamur/ui-dom/primitive/index'

import { keydownDeferral } from './keydownDeferral'
import { afterUnbind, carryContext, releasedRef, releasing, tracked } from './release'
import { useRegistered } from './useRegistered'
import { fromSolidName, isHandlerOf } from './props'

type Props = Record<string, any>

const roots = new WeakMap<AnyInstance, { readonly id: string }>()

const commit = () => flush()
// A component a part renders has its own listeners on the element: they commit after the event leaves it.
const commitAfterElement = (event: Event) =>
  (event.target as Node).ownerDocument?.defaultView?.addEventListener(event.type, commit, {
    once: true,
  })
// A fixed tag is created directly (As built, #270); `a`, `form`, `svg` and custom elements go through `dynamic`.
const numberOf = (value: unknown) => (typeof value === 'string' ? Number(value) : value)
const DIRECT = /^(?!a$|form$|svg$|path$)[a-z][a-z0-9]*$/
const RESERVED = 'render class className style ref children id partKey'.split(' ')
const TRANSPARENT = { transparent: true } as const
const RENDER_EFFECT = { sync: true, transparent: true } as const

const generatedId = (root: string, slot: string, key: unknown) =>
  `${root}-${slot}${key === undefined ? '' : `-${String(key)}`}`

const ariaValue = (name: string, value: unknown) =>
  typeof value === 'boolean' && name.startsWith('aria-') ? String(value) : value

const withState = (c: any, s: () => unknown) => (typeof c === 'function' && c.length ? c(s()) : c)

const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)

function makeInstance<P extends Primitive>(primitive: P, options: unknown): Instance<P> {
  const id = `base-ui-${Object.keys(primitive.slots).length ? createUniqueId() : ''}`
  const host: PrimitiveHost = {
    env: isServer ? 'server' : 'browser',
    id: isServer ? (slot, key) => generatedId(id, slot, key) : undefined,
  }
  const instance = createInstance(primitive, { host, options: options as never })
  roots.set(instance, { id })
  return instance
}

export function pick(props: Props, names: readonly string[], more?: Props) {
  const out: Props = {}
  for (const name of names) out[name] = props[name]
  return Object.assign(out, more)
}

export function usePrimitive<P extends Primitive>(
  primitive: P,
  options: () => OptionsOf<PrimitiveOptions<P>>,
  around?: (update: () => void) => void,
): Instance<P> {
  const instance = makeInstance(primitive, untrack(options))
  createRenderEffect(
    () => {
      const next = options()
      untrack(() => (around ? around(() => instance.update(next)) : instance.update(next)))
    },
    () => {},
    { defer: true },
  )
  onSettled(() => {
    instance.keep()
    instance.hydrated()
    return () => instance.destroy()
  })
  return instance
}

export function detachedInstance<P extends Primitive>(primitive: P): Instance<P> {
  return makeInstance(primitive, {})
}

const contexts = new Map<unknown, ReturnType<typeof createContext<AnyInstance | null>>>()
export function instanceContext(primitive: Primitive) {
  const key = (primitive.capabilities.popup as Props | undefined)?.nest ?? primitive
  if (!contexts.has(key)) contexts.set(key, createContext<AnyInstance | null>(null))
  return contexts.get(key)!
}

export function useRootInstance(primitive: Primitive, component: string) {
  const instance = useContext(instanceContext(primitive))
  if (!instance) {
    throw new Error(
      `Base UI: ${component}RootContext is missing. ` +
        `${component} parts must be placed within <${component}.Root>.`,
    )
  }
  return instance
}

type Handler = ((event: Event) => void) | readonly [(data: any, event: Event) => void, unknown]

export function invoke(handler: unknown, event: Event) {
  const user = handler as Handler | undefined
  if (typeof user === 'function') user(event)
  else if (Array.isArray(user) && typeof user[0] === 'function') user[0](user[1], event)
}

function callHandler(props: Props, type: string, event: Event) {
  const key = Object.keys(props).find((name) => isHandlerOf(name, type))
  if (key) invoke(props[key], event)
}

interface Native {
  key: string
  type: string
  capture: boolean
}

interface Source {
  attr(name: string): string | undefined
  present(): boolean
  state(): any
  names: string[]
}

const constant = (result: PartResult<any>): Source => ({
  attr: (name) => result.attrs[name],
  present: () => result.present,
  state: () => result.state ?? {},
  names: Object.keys(result.attrs),
})

function signals(first: PartResult<any>): [Source, (next: PartResult<any>) => void] {
  const names = Object.keys(first.attrs)
  const options = { ownedWrite: true }
  const attrs: Record<string, ReturnType<typeof createSignal<any>>> = {}
  for (const name of names) attrs[name] = createSignal(first.attrs[name], options)
  const [present, setPresent] = createSignal(first.present, options)
  const [state, setState] = createSignal(first.state ?? {}, options)
  return [
    { attr: (name) => attrs[name]?.[0](), present, state, names },
    afterUnbind((next: PartResult<any>) => {
      for (const name of names) attrs[name][1](next.attrs[name])
      setPresent(next.present)
      setState(next.state ?? {})
    }),
  ]
}

const snapshot = (props: Props) => {
  const out: Props = {}
  for (const key in props) out[key] = props[key]
  return out
}

function joinStyles(own: string | undefined, author: unknown) {
  // `undefined` makes Solid remove the style attribute, and with it the properties a runtime wrote.
  if (!own && !author) return isServer ? undefined : {}
  const text = typeof author === 'object' && author ? styleToString(author as Props) : author
  return parseStyleText(own && text ? `${own};${text}` : ((own || text) as string))
}

type PartRef =
  | ((element: any) => void)
  | { current: unknown }
  | readonly PartRef[]
  | null
  | undefined

function applyRef(ref: PartRef, element: Element): void {
  if (Array.isArray(ref)) for (const item of ref) applyRef(item, element)
  else if (typeof ref === 'function') ref(element)
  else if (ref) (ref as { current: unknown }).current = element
}

export interface UsePartProps {
  /** A class value, or a function of the part's state. */
  class?: unknown
  /** A style value, or a function of the part's state. */
  style?: unknown
  render?: ((props: Props, state: any) => JSX.Element) | undefined
  ref?: PartRef
  children?: JSX.Element
  [prop: string]: unknown
}

export function usePart(
  from: AnyInstance | (() => AnyInstance),
  slot: string,
  props: UsePartProps,
  tag: string = 'div',
): JSX.Element {
  const follow = typeof from === 'function' ? from : undefined
  let instance = follow ? untrack(follow) : (from as AnyInstance)
  const [instanceSignal, setInstance] = follow
    ? createSignal(instance, { ownedWrite: true })
    : [() => instance, undefined]
  const record = instance.primitive.slots[slot] as SlotRecord
  const names = Object.keys(record.props)
  const slotProps = () => pick(props, names)
  let current = untrack(slotProps)
  const key = untrack(() => props.partKey) ?? current.key
  let handle = instance.part(slot as never, { key })
  const root = roots.get(instance)!
  const generated = targetsOf(instance.primitive).has(slot)
    ? generatedId(root.id, slot, key)
    : undefined

  let source!: Source
  let write: ((next: PartResult<any>) => void) | undefined
  const onResult = (result: PartResult<any>) => {
    if (isServer) source = constant(result)
    else if (write) write(result)
    else [source, write] = signals(result)
  }
  let stop = handle.watch(() => current, onResult)
  const handlers: Props = {}
  const fresh = () => Object.assign({}, current, handlers)
  const keydown = keydownDeferral(instance.primitive, record)
  let unbind: Unbind | undefined
  const owner = getOwner()
  if (!isServer) {
    onCleanup(() => stop())
    if (follow) {
      createRenderEffect(
        follow,
        (next) => {
          instance = next
          handle = next.part(slot as never, { key })
          stop()
          stop = handle.watch(() => current, onResult)
          setInstance!(next)
        },
        { defer: true, transparent: true },
      )
    }
    for (const type of typesOf(record)) {
      const call = (event: Event) => callHandler(props, type, event)
      handlers[`on${type}`] = keydown.wrap(call, type)
    }
    if (names.length) {
      createRenderEffect(
        slotProps,
        (next) => {
          current = next
          stop()
          stop = handle.watch(() => current, onResult)
          unbind?.update(fresh())
        },
        { defer: true, transparent: true },
      )
    }
  }

  const propKeys = untrack(() => Object.keys(props))
  const skipped = [...RESERVED, ...names]
  // Capture handlers (`onClickCapture`) and a `disabled` element's pointer and touch handlers, which delegation skips, are bound natively.
  const pressable = record.press.length > 0
  const natives: Native[] = []
  const gated: Props = {}
  for (const name of propKeys) {
    if (skipped.includes(name)) continue
    if (typesOf(record).some((type) => isHandlerOf(name, type))) {
      skipped.push(name)
    } else if (/^on[A-Z]\w*Capture$/.test(name)) {
      natives.push({ key: name, type: name.slice(2, -7).toLowerCase(), capture: true })
      skipped.push(name)
    } else if (pressable && DISABLED_PRESS_TYPES.has(name.toLowerCase().slice(2))) {
      gated[name] = (event: Event) => {
        if (!isHeld(source.state())) invoke(props[name], event)
      }
      skipped.push(name)
    } else if (/^on(Pointer|Touch)/.test(name)) {
      natives.push({ key: name, type: name.slice(2).toLowerCase(), capture: false })
    }
  }
  const rest = merge(omit(props, ...skipped), gated)
  let view: Props | undefined
  const stateView = () => {
    if (view) return view
    view = {}
    for (const name of Object.keys(untrack(source.state))) {
      Object.defineProperty(view, name, { enumerable: true, get: () => source.state()[name] })
    }
    return view
  }
  const own: Props = {}
  const dflt = !isServer && (tag === 'input' || tag === 'textarea') && isDefaultValue(instance)
  for (const name of source.names) {
    Object.defineProperty(own, dflt && name === 'value' ? 'prop:defaultValue' : name, {
      enumerable: true,
      get: () => {
        const author = names.includes(name)
          ? undefined
          : ariaValue(name, props[name] ?? props[fromSolidName(name)])
        if (author !== undefined && name !== 'aria-describedby') return author
        if (name === 'aria-hidden' && name in props) return undefined
        const value = source.attr(name)
        if (name === 'tabindex') return numberOf(value)
        if (name === 'checked' && tag === 'input') return value !== undefined
        return isServer && tag === 'textarea' && name === 'value' ? textareaContent(value) : value
      },
    })
  }
  // `aria-*` takes the strings `true` and `false`: Solid writes a boolean as an empty attribute.
  const aria: Props = {}
  for (const name of propKeys) {
    if (name.startsWith('aria-')) {
      Object.defineProperty(aria, name, {
        enumerable: true,
        get: () => ariaValue(name, props[name]),
      })
    }
  }
  const resolve = (value: unknown) => (typeof value === 'function' ? value(source.state()) : value)

  const [element, setElement] = createSignal<Element | null>(null, { ownedWrite: true })
  // The effect is made once the part's children are in, so the part binds after them.
  const popupPart = 'popup' in instance.primitive.capabilities
  const startBinding = () => {
    if (isServer) return
    createEffect(
      () => [element(), instanceSignal()] as const,
      releasing(([target, inst]) => {
        if (target) {
          // An evaluation the bind causes (a controller measuring its element) is not the effect's start.
          const started = untrack(source.state)
          const unbound = bindPart(inst, slot, target, fresh(), {
            presence: !capabilitySlots(inst.primitive).has(slot),
            // A part rendered by a component handles its own events first (React's merged props).
            outer: Boolean(untrack(() => props.render)),
            // A browser blurs a focused element as its portal removes it: a popup part's blur to nowhere is judged after.
            listen: (el, type, listener, capture) => {
              const wrapped = (event: Event) =>
                popupPart && /^(focusout|blur)$/.test(type) && !(event as FocusEvent).relatedTarget
                  ? queueMicrotask(() => el.isConnected && listener(event))
                  : listener(event)
              el.addEventListener(type, wrapped, capture)
              return () => el.removeEventListener(type, wrapped, capture)
            },
          })
          unbind = unbound
          if (untrack(() => props.autofocus ?? props.autoFocus)) (target as HTMLElement).focus()
          // `watchProps` listeners run after each later evaluation, once the DOM is patched.
          const watched =
            unbound.watching &&
            runWithOwner(owner, () =>
              createRoot((dispose) => {
                createEffect(
                  () => source.state(),
                  (state) => {
                    if (state !== started) untrack(() => unbound.update(fresh()))
                  },
                  { transparent: true },
                )
                return dispose
              }),
            )
          const listeners = natives.map(({ key: name, type, capture }) => {
            const listener = (event: Event) => {
              if (capture || (target as HTMLButtonElement).disabled) invoke(props[name], event)
            }
            target.addEventListener(type, listener, capture)
            return () => target.removeEventListener(type, listener, capture)
          })
          // A press commits when its handlers end: the popup's focus microtask needs the document.
          if (keydown.enabled) listeners.push(keydown.attach(target, unbound))
          if ('popup' in inst.primitive.capabilities) {
            const types = record.press.length
              ? ['click', 'keydown', 'keyup']
              : typesOf(record).filter((type) => /^(pointer|touch)/.test(type))
            const commitType = untrack(() => props.render) ? commitAfterElement : commit
            for (const type of types) target.addEventListener(type, commitType)
            listeners.push(() => {
              for (const type of types) target.removeEventListener(type, commitType)
            })
          }
          return () => {
            for (const remove of listeners) remove()
            if (watched) watched()
            if (unbind === unbound) unbind = undefined
            unbound()
          }
        }
      }),
      TRANSPARENT,
    )
  }

  const create = () => {
    const id = () => (props.id ?? source.attr('id') ?? generated) as string | undefined
    useRegistered(() => handle, id)
    const hold = releasedRef(
      setElement,
      untrack(() => props.ref),
    )
    const render = untrack(() => props.render)
    const read = () => withState(props.children, stateView)
    // A render's component may give the children a context: they are made where it calls this, once, owned by the part.
    const host = getOwner()
    let made: (() => JSX.Element) | undefined
    const lazyChildren = () => {
      if (!made) {
        const site = getOwner()
        runWithOwner(host, () =>
          createRoot(() => {
            carryContext(site, getOwner())
            made = createMemo(read, TRANSPARENT)
          }, TRANSPARENT),
        )
      }
      return made!()
    }
    if (render) onCleanup(() => (made = undefined))
    const children = render ? undefined : createMemo(read)
    const ref = (target: Element) => {
      hold(target)
      const user = untrack(() => props.ref)
      // Owned by nothing, as the element's ref has always run: a ref callback may write signals.
      runWithOwner(null, () => applyRef(user, target))
    }
    const reached = keydown.reached
    const base = merge(rest, aria, own, reached, {
      get children() {
        return render ? lazyChildren : children!()
      },
      get id() {
        return props.id ?? source.attr('id') ?? generated
      },
      get class() {
        const text = resolve(props.class) as string | undefined
        const fromState =
          typeof props.className === 'function' ? props.className(source.state()) : undefined
        return text && fromState ? `${text} ${fromState}` : text || fromState || undefined
      },
      get style() {
        return joinStyles(source.attr('style'), resolve(props.style))
      },
      get 'aria-describedby'() {
        const slotIds = source.attr('aria-describedby')
        const author = names.includes('aria-describedby') ? undefined : props['aria-describedby']
        return slotIds && author ? `${author} ${slotIds}` : (slotIds ?? author)
      },
      ref,
    })
    const merged =
      render || tag !== 'button'
        ? base
        : merge(base, {
            get type() {
              return base.type ?? 'button'
            },
          })
    if (render) {
      startBinding()
      return render(merged, stateView())
    }
    if (isServer || !DIRECT.test(tag)) {
      startBinding()
      return dynamic(() => tag, { static: true })(merged as never)
    }
    const node = getNextElement(() => document.createElement(tag)) as HTMLElement
    const applied: Props = {}
    const adopting = isHydrating()
    let created = false
    createRenderEffect(
      () => snapshot(merged),
      (attributes) => {
        if (!created) {
          if (adopting && tag === 'textarea') delete attributes['prop:defaultValue']
          created = true
          ref(node)
        }
        // Solid writes `value` on every run, resetting a selection: a live text is written only when it differs.
        const live = !dflt && /^(input|textarea)$/.test(tag) && attributes.value !== undefined
        const text = String(attributes.value)
        if (live) delete attributes.value
        assign(node, attributes, true, applied, true)
        const input = node as HTMLInputElement
        if (live && input.value !== text) input.value = text
        if (live && tag === 'input' && input.defaultValue !== text) input.defaultValue = text
      },
      RENDER_EFFECT,
    )
    insert(node, children)
    startBinding()
    runHydrationEvents()
    return node as unknown as JSX.Element
  }

  const content = createMemo(tracked(props, () => (source.present() ? untrack(create) : undefined)))
  return content as unknown as JSX.Element
}

export type Tags<P extends Primitive> = { readonly [K in SlotName<P>]?: string }
type Resolved<V, State> = V | ((state: State) => V)

export type PartProps<P extends Primitive, K extends SlotName<P>> = Omit<
  JSX.HTMLAttributes<HTMLElement>,
  'class' | 'style' | 'ref'
> &
  SlotPropsOf<P, K> & {
    class?: Resolved<JSX.HTMLAttributes<HTMLElement>['class'], SlotStateOf<P, K>>
    style?: Resolved<JSX.HTMLAttributes<HTMLElement>['style'], SlotStateOf<P, K>>
    render?: ((props: Props, state: SlotStateOf<P, K>) => JSX.Element) | undefined
    ref?: ((element: HTMLElement) => void) | ((element: HTMLElement) => void)[] | undefined
  }

type RootProps<P extends Primitive> = OptionsOf<PrimitiveOptions<P>> & {
  children?: JSX.Element
} & ('root' extends keyof Tags<P> ? Partial<PartProps<P, 'root' & SlotName<P>>> : {})

export type Parts<P extends Primitive, T> = {
  Root: Component<RootProps<P>>
} & {
  [K in keyof T & SlotName<P> as K extends 'root' ? never : Capitalize<K>]: Component<
    PartProps<P, K>
  >
}

export type RootCapability = (
  instance: AnyInstance,
  options: Props,
  props: Props,
) => { props: Props; after?: () => JSX.Element }

export function useSelect<T>(instance: AnyInstance, select: (s: any, o?: any) => T): () => T {
  if (isServer) return () => select(instance.state, instance.options)
  const read = (tracker?: Parameters<AnyInstance['view']>[0]) => ({
    value: select(instance.view(tracker).state, instance.view(tracker).options),
  })
  const [box, set] = createSignal(untrack(read), {
    ownedWrite: true,
    equals: (a, b) => Object.is(a.value, b.value),
  })
  const stop = instance.watch((tracker) => set(read(tracker)))
  onCleanup(stop)
  return () => box().value
}

const componentOf = (primitive: Primitive) => primitive.name.split('-').map(capitalize).join('')

export const slotPart =
  (primitive: Primitive, slot: string, tag?: string) => (props: UsePartProps) =>
    usePart(useRootInstance(primitive, componentOf(primitive)), slot, props, tag)

export function slotParts(primitive: Primitive, tags: Record<string, string | undefined>) {
  const parts: Record<string, Component<any>> = {}
  for (const slot in tags)
    if (slot !== 'root') parts[capitalize(slot)] = slotPart(primitive, slot, tags[slot])
  return parts
}

export function createParts<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  capability?: RootCapability,
  extra?: (props: Props) => () => Props,
): Parts<P, T> {
  const Context = instanceContext(primitive)
  const options = optionKeys(primitive)
  const parts = slotParts(primitive, tags)
  const RootPart = 'root' in tags ? slotPart(primitive, 'root', tags.root as string) : undefined
  parts.Root = (props: Props) => {
    const add = extra?.(props)
    const instance = usePrimitive(primitive, () => pick(props, options, add?.()) as never)
    const rest = omit(props, ...options)
    const control = capability?.(instance, props, rest)
    return createComponent(Context, {
      value: instance,
      get children() {
        onSettled(isHydrating() ? () => queueMicrotask(instance.commit) : instance.commit)
        return RootPart
          ? [createComponent(RootPart, control?.props ?? rest), control?.after?.()]
          : [props.children, control?.after?.()]
      },
    })
  }
  return parts as never
}
