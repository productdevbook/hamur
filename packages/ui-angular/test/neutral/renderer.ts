/**
 * A small renderer for the neutral element model on top of Angular's programmatic APIs. Plain
 * elements are created with the DOM; a Base UI part is an element on which `createComponent`
 * instantiates the part's directive (`directives` + `bindings`), so the directives run exactly as
 * they do from a template, with the real element injector hierarchy. Updating patches the DOM and
 * writes the signals that the input bindings read.
 */
import {
  createComponent,
  Directive,
  ElementRef,
  Injector,
  effect,
  inject,
  inputBinding,
  outputBinding,
  signal,
  untracked,
  Component,
  provideZonelessChangeDetection,
} from '@angular/core'
import type {
  ApplicationRef,
  ComponentRef,
  EnvironmentInjector,
  Provider,
  Type,
  WritableSignal,
} from '@angular/core'
import { SIGNAL } from '@angular/core/primitives/signals'
import { IMAGE_CONFIG } from '@angular/common'
import { createApplication } from '@angular/platform-browser'
import { hostAnchors } from '../../src/internals/hostAnchors'
import { CONTENT_RENDERER } from '../../src/internals/content'
import type { ContentRenderer } from '../../src/internals/content'

/** An input that has no value yet: it keeps the default its directive declares. */
const UNSET = Symbol('unset')

/** Reports a part's directive instance to the renderer, which needs the defaults of its inputs. */
const probes = new WeakMap<Element, { report: (injector: Injector) => void }>()

@Directive({ selector: 'base-ui-test-probe' })
class Probe {
  constructor() {
    probes.get(inject(ElementRef).nativeElement)?.report(inject(Injector))
  }
}

/** A part that is a component takes the host element itself; a directive is put on an empty component's. */
const isComponent = (type: Type<unknown>) => Boolean((type as { ɵcmp?: unknown }).ɵcmp)

const definitionOf = (type: Type<unknown>) => (type as any).ɵcmp ?? (type as any).ɵdir

/** An empty component: only here so `createComponent` has something to put the directives on. */
@Component({ selector: 'base-ui-test-anchor', template: '' })
export class Anchor {}

export interface PartDef {
  kind: 'part'
  directive: Type<unknown>
  tag: string
  /** Prop name to emitter name and the argument list of the neutral callback. */
  outputs: Record<string, [emitter: string, args: (event: any) => unknown[]]>
  /** The outputs bound only when the test gives a handler: the part asks whether a template listens. */
  onlyGiven?: readonly string[]
  /** Extra DOM properties the part reads as inputs under another name. */
  rename?: Record<string, string>
  validity?: boolean
  /** On the server the part's inputs are applied before its children render, as in a template, so a host child reads the Root's state in the first pass. */
  inputsFirst?: boolean
  /** The part renders no element (a Root on an `ng-container`): its directive sits on a detached host and the children go into the parent. */
  noElement?: boolean
  /** The part is an `ng-template` directive (Portal): a bridge component with the template renders it, see `customParts.template`. */
  template?: Type<unknown>
  /** What a function child receives, read from the part's instance in a reactive context. Defaults to `{ payload }`. */
  childArgs?: (instance: any) => unknown
  /** Renders the function child for those args when it is not one call (`HiddenItems` calls it per entry). */
  renderChild?: (fn: (args: any) => unknown, args: unknown) => ANode[]
  /** The part's own instance class, for a part that renders more than its children (Virtualizer). */
  inst?: new (node: ANode & { t: 'part' }, env: Env) => PartInst
}

export interface HostDef {
  kind: 'host'
  fn: (props: any) => unknown
}

export type ANode =
  | { t: 'text'; value: string }
  | { t: 'el'; tag: string; props: Record<string, any>; children: ANode[]; key: unknown }
  | {
      t: 'part'
      def: PartDef
      tag: string
      props: Record<string, any>
      children: ANode[]
      key: unknown
      /** A part given as the render element: its directive goes on the same host. */
      with?: { def: PartDef; props: Record<string, any> }
    }
  | { t: 'host'; def: HostDef; props: Record<string, any>; key: unknown }
  | { t: 'frag'; children: ANode[]; key: unknown }
  /** A `null`, `false` or `undefined` child: renders nothing but keeps the position of its siblings. */
  | { t: 'empty'; key?: unknown }

export interface Env {
  app: ApplicationRef
  injector: EnvironmentInjector
  /** Nearest element injector above the node being created. */
  parentInjector: Injector | undefined
  invalidate(host: HostInst): void
  /** Renders every host whose state changed, then runs change detection. */
  flush(): void
  renderHost(def: HostDef, props: any, host: HostInst): unknown
  /** Runs the effects of a function component after its DOM is in place. */
  commitHost?(host: HostInst): void
  /** Runs the effects of the function components rendered since the last flush. */
  commitPending?(): void
  disposeHost?(host: HostInst): void
}

export interface Inst {
  node: ANode
  /** The DOM nodes that stand for this instance, in order. */
  nodes(): Node[]
  patch(next: ANode): void
  destroy(): void
}

const UNITLESS = new Set([
  'opacity',
  'zIndex',
  'flex',
  'flexGrow',
  'flexShrink',
  'order',
  'zoom',
  'lineHeight',
  'fontWeight',
])
const PROPERTIES = new Set(['checked', 'value', 'indeterminate', 'selected', 'multiple'])
const BOOLEAN_ATTRIBUTES = new Set([
  'disabled',
  'required',
  'readOnly',
  'noValidate',
  'autoFocus',
  'hidden',
  'open',
  'multiple',
  'formNoValidate',
])
// React's "booleanish" string attributes: `false` is written as "false", not removed.
const BOOLEANISH_ATTRIBUTES = new Set([
  'contentEditable',
  'draggable',
  'spellCheck',
  'autoReverse',
  'externalResourcesRequired',
  'focusable',
  'preserveAlpha',
])

const ATTRIBUTE_NAMES: Record<string, string> = {
  htmlFor: 'for',
  tabIndex: 'tabindex',
  readOnly: 'readonly',
  noValidate: 'novalidate',
  autoFocus: 'autofocus',
  formNoValidate: 'formnovalidate',
  className: 'class',
  acceptCharset: 'accept-charset',
  httpEquiv: 'http-equiv',
  colSpan: 'colspan',
  rowSpan: 'rowspan',
  maxLength: 'maxlength',
  minLength: 'minlength',
  contentEditable: 'contenteditable',
  spellCheck: 'spellcheck',
  autoComplete: 'autocomplete',
  inputMode: 'inputmode',
}

function toKebab(name: string) {
  return name.startsWith('--') ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
}

function eventTypeOf(element: HTMLElement, name: string) {
  const base = name.replace(/Capture$/, '')
  switch (base) {
    case 'onDoubleClick':
      return 'dblclick'
    case 'onFocus':
      return 'focusin'
    case 'onBlur':
      return 'focusout'
    case 'onChange': {
      const type = (element as HTMLInputElement).type
      return element.tagName === 'SELECT' ||
        type === 'checkbox' ||
        type === 'radio' ||
        type === 'file'
        ? 'change'
        : 'input'
    }
    default:
      return base.slice(2).toLowerCase()
  }
}

const isHandler = (name: string) => /^on[A-Z]/.test(name)

const CAMEL_CASE_ATTRIBUTES = new Set([
  'accessKey',
  'allowFullScreen',
  'autoCapitalize',
  'autoCorrect',
  'autoPlay',
  'autoSave',
  'cellPadding',
  'cellSpacing',
  'controlsList',
  'crossOrigin',
  'dateTime',
  'dirName',
  'disablePictureInPicture',
  'disableRemotePlayback',
  'encType',
  'enterKeyHint',
  'fetchPriority',
  'formAction',
  'formEncType',
  'formMethod',
  'formTarget',
  'hrefLang',
  'imageSizes',
  'imageSrcSet',
  'itemId',
  'itemProp',
  'itemRef',
  'itemScope',
  'itemType',
  'mediaGroup',
  'playsInline',
  'radioGroup',
  'referrerPolicy',
  'srcDoc',
  'srcLang',
  'srcSet',
  'useMap',
])

/** A camelCase prop that is no DOM attribute or property: React drops it from a part that does not use it. */
const isUnknownCamelCase = (name: string) =>
  /[A-Z]/.test(name) &&
  !isHandler(name) &&
  !(name in ATTRIBUTE_NAMES) &&
  !CAMEL_CASE_ATTRIBUTES.has(name) &&
  !BOOLEAN_ATTRIBUTES.has(name) &&
  !BOOLEANISH_ATTRIBUTES.has(name) &&
  !['defaultValue', 'defaultChecked', 'dangerouslySetInnerHTML'].includes(name)

/** Writes plain element props (React names) and keeps the previous ones to undo what changed. */
class ElementProps {
  private listeners = new Map<
    string,
    { type: string; capture: boolean; listener: EventListener; handler: Function }
  >()
  private style = new Set<string>()
  private attrs = new Set<string>()
  private refValue: any

  constructor(
    private readonly element: HTMLElement,
    private readonly after: () => void = () => {},
  ) {}

  update(props: Record<string, any>, skip: (name: string) => boolean = () => false) {
    const element = this.element
    const attrs = new Set<string>()
    for (const name of Object.keys(props)) {
      const value = props[name]
      if (name === 'children' || name === 'key' || name === 'ref' || skip(name)) {
        continue
      }
      if (name === 'style') {
        this.updateStyle(value)
        continue
      }
      if (isHandler(name)) {
        this.updateHandler(name, value)
        continue
      }
      if (name === 'dangerouslySetInnerHTML') {
        if (element.innerHTML !== value.__html) {
          element.innerHTML = value.__html
        }
        continue
      }
      if (name === 'defaultValue' || name === 'defaultChecked') {
        if (!attrs.has(name) && !this.attrs.has(name)) {
          if (name === 'defaultValue') {
            ;(element as HTMLInputElement).defaultValue = String(value)
          } else {
            ;(element as HTMLInputElement).defaultChecked = Boolean(value)
          }
        }
        attrs.add(name)
        continue
      }
      if (PROPERTIES.has(name)) {
        const target = element as any
        const next = name === 'value' ? (value == null ? '' : String(value)) : Boolean(value)
        if (target[name] !== next) {
          target[name] = next
        }
        continue
      }
      attrs.add(name)
      const attribute = ATTRIBUTE_NAMES[name] ?? name
      if (value == null || value === false) {
        if (
          value === false &&
          (/^(aria-|data-)/.test(attribute) || BOOLEANISH_ATTRIBUTES.has(name))
        ) {
          element.setAttribute(attribute, 'false')
        } else {
          element.removeAttribute(attribute)
        }
      } else if (
        value === true &&
        (BOOLEAN_ATTRIBUTES.has(name) ||
          (!/^(aria-|data-)/.test(attribute) && name !== 'draggable'))
      ) {
        element.setAttribute(
          attribute,
          BOOLEAN_ATTRIBUTES.has(name) || attribute === 'hidden' ? '' : 'true',
        )
      } else {
        element.setAttribute(attribute, String(value))
      }
    }
    for (const name of this.attrs) {
      if (!attrs.has(name) && name !== 'defaultValue' && name !== 'defaultChecked') {
        element.removeAttribute(ATTRIBUTE_NAMES[name] ?? name)
      }
    }
    this.attrs = attrs
    for (const [name, entry] of this.listeners) {
      if (!(name in props) || typeof props[name] !== 'function') {
        element.removeEventListener(entry.type, entry.listener, entry.capture)
        this.listeners.delete(name)
      }
    }
  }

  private updateStyle(value: any) {
    const element = this.element
    const next = new Set<string>()
    if (typeof value === 'string') {
      element.setAttribute('style', value)
    } else if (value) {
      for (const key of Object.keys(value)) {
        const v = value[key]
        if (v == null || v === false || v === '') {
          continue
        }
        const name = toKebab(key)
        next.add(name)
        element.style.setProperty(
          name,
          typeof v === 'number' && v !== 0 && !key.startsWith('--') && !UNITLESS.has(key)
            ? `${v}px`
            : String(v),
        )
      }
    }
    for (const name of this.style) {
      if (!next.has(name)) {
        element.style.removeProperty(name)
      }
    }
    this.style = next
  }

  private updateHandler(name: string, handler: unknown) {
    if (typeof handler !== 'function') {
      return
    }
    const existing = this.listeners.get(name)
    if (existing) {
      existing.handler = handler
      return
    }
    const entry: { type: string; capture: boolean; listener: EventListener; handler: Function } = {
      type: eventTypeOf(this.element, name),
      capture: name.endsWith('Capture'),
      handler,
      listener: (event) => {
        entry.handler(event)
        // React renders the state a discrete event changed before the event finishes.
        this.after()
      },
    }
    this.listeners.set(name, entry)
    this.element.addEventListener(entry.type, entry.listener, entry.capture)
  }

  ref(ref: any, element: HTMLElement | null) {
    if (ref === this.refValue) {
      return
    }
    this.callRef(this.refValue, null)
    this.refValue = ref
    this.callRef(ref, element)
  }

  private callRef(ref: any, value: HTMLElement | null) {
    if (typeof ref === 'function') {
      ref(value)
    } else if (ref && typeof ref === 'object') {
      ref.current = value
    }
  }

  dispose() {
    this.callRef(this.refValue, null)
    for (const entry of this.listeners.values()) {
      this.element.removeEventListener(entry.type, entry.listener, entry.capture)
    }
    this.listeners.clear()
  }
}

function anchorOf(element: Element): Node {
  return element.isConnected || element.parentNode ? element : (hostAnchors.get(element) ?? element)
}

class TextInst implements Inst {
  readonly dom: Text
  constructor(public node: ANode) {
    this.dom = document.createTextNode((node as ANode & { t: 'text' }).value)
  }
  nodes() {
    return [this.dom]
  }
  patch(next: ANode) {
    this.node = next
    if (next.t === 'text' && this.dom.data !== next.value) {
      this.dom.data = next.value
    }
  }
  destroy() {
    this.dom.remove()
  }
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const SVG_PARTS = new Set(['svg', 'path'])

class ElInst implements Inst {
  readonly element: HTMLElement
  protected readonly props: ElementProps
  protected children: Inst[] = []
  protected componentRef: ComponentRef<Anchor> | undefined

  constructor(
    public node: ANode & { t: 'el' | 'part' },
    protected readonly env: Env,
  ) {
    this.element =
      node.t === 'part' && SVG_PARTS.has(node.tag)
        ? (document.createElementNS(SVG_NAMESPACE, node.tag) as unknown as HTMLElement)
        : document.createElement(node.tag)
    this.props = new ElementProps(this.element, () => env.flush())
  }

  /** Called by the parent after creation, before children are rendered. */
  init() {
    const node = this.node as ANode & { t: 'el' }
    this.props.update(node.props)
    this.props.ref(node.props.ref, this.element)
    this.renderChildren(node.children)
  }

  protected renderChildren(next: ANode[], injector = this.env.parentInjector) {
    this.children = reconcile(
      this.element,
      this.children,
      next,
      { ...this.env, parentInjector: injector },
      null,
    )
  }

  nodes() {
    return [anchorOf(this.element)]
  }

  patch(next: ANode) {
    this.node = next as any
    const node = next as ANode & { t: 'el' }
    this.props.update(node.props)
    this.props.ref(node.props.ref, this.element)
    this.renderChildren(node.children)
  }

  destroy() {
    this.props.dispose()
    for (const child of this.children) {
      child.destroy()
    }
    this.componentRef?.destroy()
    this.element.remove()
  }
}

const bound = new WeakMap<object, DirectiveBindings>()

/**
 * What a part's input holds as its binding wrote it, before Angular's first change detection has
 * applied it to the directive: a host child that renders in that pass reads its parent's inputs
 * here, as in an application, where they are set before the children render. `undefined` when the
 * part gives the input no value.
 */
export function boundInput(directive: object, name: string): { value: unknown } | undefined {
  const value = bound.get(directive)?.signals.get(name)?.()
  return value === undefined || value === UNSET ? undefined : { value }
}

/** The bindings of one directive of a part: a signal per input, and the handler of each output. */
class DirectiveBindings {
  readonly signals = new Map<string, WritableSignal<unknown>>()
  readonly inputNames: Set<string>
  /** What each input holds before any binding wrote to it: what an input without a value reads. */
  readonly defaults = new Map<string, unknown>()
  readonly outputHandlers = new Map<string, { current: Function }>()

  constructor(readonly def: PartDef) {
    this.inputNames = inputsOf(def.directive)
  }

  split(props: Record<string, any>) {
    const { def } = this
    const inputProps: Record<string, any> = {}
    const domProps: Record<string, any> = {}
    const handlers: Record<string, Function> = {}
    for (const name of Object.keys(props)) {
      const value = props[name]
      // A function child is an input of the parts that take one (`Progress.Value`'s `children`).
      if (name === 'children' && typeof value === 'function' && this.inputNames.has('children')) {
        inputProps.children = value
        continue
      }
      if (name === 'children' || name === 'key') {
        continue
      }
      if (name in def.outputs) {
        handlers[name] = value
        continue
      }
      const inputName = def.rename?.[name] ?? name
      if (name === 'style' && typeof value === 'function') {
        inputProps.styleFn = value
      } else if (
        name === 'style' &&
        value != null &&
        typeof value === 'object' &&
        this.inputNames.has('styleFn')
      ) {
        // Merged with the part's own styles, as React merges the `style` prop into them: written
        // apart, a style the part sets and later drops (`max-height`) would take the prop's with it.
        inputProps.styleFn = () => value
      } else if (name !== 'style' && this.inputNames.has(inputName)) {
        inputProps[inputName] = value
      } else if (!isUnknownCamelCase(name)) {
        domProps[name] = value
      }
    }
    return { inputProps, domProps, handlers }
  }

  /**
   * Every input the directive declares is bound, not only the ones the part has now: a prop that
   * appears later (`setProps`, `rerender`) cannot be bound after creation. One without a value
   * reads its current value from the instance (its default), which writes nothing.
   */
  bindings(inputProps: Record<string, any>, handlers: Record<string, Function>) {
    const outputs = outputsOf(this.def.directive)
    const bindings = [] as any[]
    for (const name of this.inputNames) {
      this.signals.set(name, signal(name in inputProps ? inputProps[name] : UNSET))
    }
    for (const [name, sig] of this.signals) {
      bindings.push(
        inputBinding(name, () => {
          const value = sig()
          return value === UNSET ? this.defaults.get(name) : value
        }),
      )
    }
    for (const prop of Object.keys(this.def.outputs)) {
      const [emitter, args] = this.def.outputs[prop]
      if (outputs.has(emitter) && (handlers[prop] || !this.def.onlyGiven?.includes(prop))) {
        const current = { current: handlers[prop] as Function }
        this.outputHandlers.set(prop, current)
        bindings.push(outputBinding(emitter, (event: unknown) => current.current?.(...args(event))))
      }
    }
    return bindings
  }

  /** The default of every input, read from the instance before a binding has written to it. */
  readDefaults(injector: Injector) {
    const { directive } = this.def
    const instance = injector.get(directive)
    for (const name of this.inputNames) {
      const entry = definitionOf(directive)?.inputs?.[name]
      const [owner, property] = entry
        ? [instance, Array.isArray(entry) ? entry[0] : entry]
        : hostDirectiveInput(directive, name, injector)
      const value = (owner as Record<string, unknown>)[property]
      try {
        this.defaults.set(
          name,
          typeof value === 'function' && (value as { [SIGNAL]?: unknown })[SIGNAL]
            ? untracked(value as () => unknown)
            : value,
        )
      } catch {
        // A required input has no default; it reads `undefined` until the part has a value for it.
      }
    }
  }

  update(inputProps: Record<string, any>, handlers: Record<string, Function>) {
    for (const [name, sig] of this.signals) {
      sig.set(name in inputProps ? inputProps[name] : UNSET)
    }
    for (const [prop, current] of this.outputHandlers) {
      current.current = handlers[prop]
    }
  }
}

export class PartInst extends ElInst {
  private readonly own: DirectiveBindings
  /** The part given as the render element (`render={<TransferList.Action />}`): a second directive on the host. */
  private readonly rendered: DirectiveBindings | undefined

  constructor(node: ANode & { t: 'part' }, env: Env) {
    super(node, env)
    this.own = new DirectiveBindings(node.def)
    this.rendered = node.with ? new DirectiveBindings(node.with.def) : undefined
  }

  override init() {
    const node = this.node as ANode & { t: 'part' }
    const { inputProps, domProps, handlers } = this.split(node)
    // Plain attributes first, as a template's static attributes are in place before directives run.
    this.props.update(domProps, (name) => name === 'ref' || isHandler(name))
    const ownBindings = this.own.bindings(inputProps, handlers)
    const asComponent = isComponent(node.def.directive)
    const directives: any[] = asComponent
      ? []
      : [{ type: node.def.directive, bindings: ownBindings }]
    if (this.rendered) {
      const rendered = this.rendered.split(node.with!.props)
      directives.push({
        type: node.with!.def.directive,
        bindings: this.rendered.bindings(rendered.inputProps, rendered.handlers),
      })
    }
    probes.set(this.element, {
      report: (injector) => {
        this.own.readDefaults(injector)
        this.rendered?.readDefaults(injector)
      },
    })
    this.componentRef = createComponent(asComponent ? (node.def.directive as Type<any>) : Anchor, {
      environmentInjector: this.env.injector,
      hostElement: this.element,
      elementInjector: this.env.parentInjector,
      directives: [...directives, Probe],
      ...(asComponent ? { bindings: ownBindings } : {}),
    })
    probes.delete(this.element)
    bound.set(this.componentRef.injector.get(node.def.directive) as object, this.own)
    // `createComponent` marks its host as an application root; a directive's host in a template has no such attribute.
    this.element.removeAttribute('ng-version')
    this.env.app.attachView(this.componentRef.hostView)
    // Listeners of the consumer are added after the directive's constructor ran, as in a template.
    this.addNativeHandlers(domProps)
    this.props.ref(node.props.ref, this.element)
    if (node.def.inputsFirst && (globalThis as { ngServerMode?: boolean }).ngServerMode) {
      this.componentRef.changeDetectorRef.detectChanges()
    }
    this.renderChildren(node.children, this.componentRef.injector)
  }

  private addNativeHandlers(domProps: Record<string, any>) {
    this.props.update(domProps, (name) => name === 'ref')
  }

  /** The own directive's inputs and outputs; the element gets the rest of both parts' props. */
  private split(node: ANode & { t: 'part' }) {
    const own = this.own.split(node.props)
    if (!node.with) {
      return own
    }
    const rendered = this.rendered!.split(node.with.props)
    return { ...own, domProps: { ...own.domProps, ...rendered.domProps } }
  }

  override patch(next: ANode) {
    this.node = next as any
    const node = next as ANode & { t: 'part' }
    const { inputProps, domProps, handlers } = this.split(node)
    this.props.update(domProps, (name) => name === 'ref')
    this.props.ref(node.props.ref, this.element)
    this.own.update(inputProps, handlers)
    if (this.rendered && node.with) {
      const rendered = this.rendered.split(node.with.props)
      this.rendered.update(rendered.inputProps, rendered.handlers)
    }
    this.renderChildren(node.children, this.componentRef!.injector)
  }
}

/** A part without an element (Dialog.Root): the directive sits on a detached host element, the children are rendered into the parent. */
class NoElementInst extends PartInst {
  private readonly end = document.createTextNode('')
  private childFn: ((state: any) => unknown) | undefined

  constructor(
    node: ANode & { t: 'part' },
    env: Env,
    private readonly parent: () => Node,
  ) {
    super(node, env)
  }

  start(before: Node | null) {
    this.parent().insertBefore(this.end, before)
    // A part that inserts siblings of its host (the Select's hidden input) places them after the content.
    hostAnchors.set(this.element, this.end)
    this.init()
  }

  private fromFunction = false

  protected override renderChildren(next: ANode[], injector = this.env.parentInjector) {
    // A function child is rendered by the effect below, not by the base class's passes.
    if (this.childFn && !this.fromFunction) {
      return
    }
    this.children = reconcile(
      this.parent(),
      this.children,
      next,
      { ...this.env, parentInjector: injector },
      this.end,
    )
  }

  private childArgs(instance: any) {
    const read = this.def().childArgs
    return read ? read(instance) : { payload: instance.payload?.() }
  }

  private renderFunction(args: unknown) {
    this.fromFunction = true
    try {
      const render = this.def().renderChild
      this.renderChildren(
        render ? render(this.childFn!, args) : [this.childFn!(args) as ANode],
        this.componentRef!.injector,
      )
    } finally {
      this.fromFunction = false
    }
  }

  override init() {
    const node = this.node as ANode & { t: 'part' }
    const fn = node.props.children
    this.childFn = typeof fn === 'function' ? fn : undefined
    super.init()
    if (this.childFn && this.componentRef) {
      const instance = this.componentRef.injector.get(node.def.directive) as any
      effect(
        () => {
          const args = this.childArgs(instance)
          untracked(() => this.renderFunction(args))
        },
        { injector: this.componentRef.injector },
      )
    }
  }

  override patch(next: ANode) {
    const fn = (next as ANode & { t: 'part' }).props.children
    this.childFn = typeof fn === 'function' ? fn : undefined
    super.patch(next)
    if (this.childFn && this.componentRef) {
      const instance = this.componentRef.injector.get(this.def().directive) as any
      this.renderFunction(untracked(() => this.childArgs(instance)))
    }
  }

  private def() {
    return (this.node as ANode & { t: 'part' }).def
  }

  override nodes() {
    return [...this.children.flatMap((child) => child.nodes()), this.end]
  }

  override destroy() {
    for (const child of this.children) {
      child.destroy()
    }
    this.children = []
    this.props.dispose()
    this.componentRef?.destroy()
    this.end.remove()
  }
}

class EmptyInst implements Inst {
  constructor(public node: ANode) {}
  nodes() {
    return []
  }
  patch(next: ANode) {
    this.node = next
  }
  destroy() {}
}

class FragInst implements Inst {
  private children: Inst[] = []
  private readonly end = document.createTextNode('')
  constructor(
    public node: ANode & { t: 'frag' },
    private readonly env: Env,
    private readonly parent: () => Node,
  ) {}
  init(before: Node | null) {
    const parent = this.parent()
    parent.insertBefore(this.end, before)
    this.children = reconcile(parent, this.children, this.node.children, this.env, this.end)
  }
  nodes() {
    return [...this.children.flatMap((child) => child.nodes()), this.end]
  }
  patch(next: ANode) {
    this.node = next as any
    this.children = reconcile(
      this.parent(),
      this.children,
      (next as any).children,
      this.env,
      this.end,
    )
  }
  destroy() {
    for (const child of this.children) {
      child.destroy()
    }
    this.end.remove()
  }
}

export const dirtyHosts = new Set<HostInst>()

export class HostInst implements Inst {
  private child: FragInst | undefined
  private dirty = false
  private destroyed = false
  props: any
  constructor(
    public node: ANode & { t: 'host' },
    private readonly env: Env,
    private readonly parent: () => Node,
  ) {
    this.props = node.props.p
  }
  render(before: Node | null) {
    const output = this.env.renderHost(this.node.def, this.props, this)
    const frag = { t: 'frag', children: [output as ANode], key: null } as ANode & { t: 'frag' }
    if (!this.child) {
      this.child = new FragInst(frag, this.env, this.parent)
      this.child.init(before)
    } else {
      this.child.patch(frag)
    }
    this.env.commitHost?.(this)
  }
  invalidate() {
    if (this.dirty || this.destroyed) {
      return
    }
    this.dirty = true
    dirtyHosts.add(this)
    queueMicrotask(() => this.env.flush())
  }

  /** Re-renders if the state changed since the last render. */
  renderIfDirty() {
    if (this.dirty && !this.destroyed) {
      this.dirty = false
      this.render(null)
    }
  }
  /** The injector a function component's hooks run in: the nearest element injector above it. */
  get injector() {
    return this.env.parentInjector ?? this.env.injector
  }
  nodes() {
    return this.child?.nodes() ?? []
  }
  patch(next: ANode) {
    this.node = next as any
    this.props = (next as any).props.p
    this.dirty = false
    this.render(null)
  }
  destroy() {
    this.destroyed = true
    this.child?.destroy()
    this.env.disposeHost?.(this)
  }
}

/** The instance of the host directive that exposes `name` on `directive`, and its property. */
function hostDirectiveInput(
  directive: Type<unknown>,
  name: string,
  injector: Injector,
): [unknown, string] {
  for (const host of (directive as any).ɵdir?.hostDirectives ?? []) {
    if (typeof host !== 'object' || host === null) {
      continue
    }
    for (const [own, exposed] of Object.entries(host.inputs ?? {})) {
      if (exposed === name) {
        const entry = host.directive.ɵdir?.inputs?.[own]
        return [injector.get(host.directive), Array.isArray(entry) ? entry[0] : (entry ?? own)]
      }
    }
  }
  return [{}, name]
}

function inputsOf(directive: Type<unknown>): Set<string> {
  return namesOf(directive, 'inputs')
}

function outputsOf(directive: Type<unknown>): Set<string> {
  return namesOf(directive, 'outputs')
}

/** The directive's own names, and those its `hostDirectives` expose on it. */
function namesOf(directive: Type<unknown>, kind: 'inputs' | 'outputs'): Set<string> {
  const def = definitionOf(directive)
  const names = new Set(Object.keys(def?.[kind] ?? {}))
  for (const host of def?.hostDirectives ?? []) {
    if (typeof host === 'object' && host !== null) {
      for (const name of Object.values(host[kind] ?? {}) as string[]) {
        names.add(name)
      }
    }
  }
  return names
}

function flatten(nodes: ANode[], out: ANode[] = []) {
  for (const node of nodes) {
    if (node == null || (node as any) === false || (node as any) === true) {
      out.push({ t: 'empty' })
      continue
    }
    if (Array.isArray(node)) {
      flatten(node, out)
    } else {
      out.push(node)
    }
  }
  return out
}

function sameKind(inst: Inst, next: ANode) {
  const current = inst.node
  if (current.t !== next.t) {
    return false
  }
  switch (next.t) {
    case 'el':
      return (current as typeof next).tag === next.tag
    case 'part':
      return (
        (current as typeof next).def === next.def &&
        (current as typeof next).tag === next.tag &&
        (current as typeof next).with?.def === next.with?.def
      )
    case 'host':
      return (current as typeof next).def.fn === next.def.fn
    default:
      return true
  }
}

/** Parts that are not an element with a directive (Field.Validity) are created by a factory the adapter registers. */
export const customParts: {
  validity?: (node: ANode & { t: 'part' }, env: Env) => Inst & { element: HTMLElement }
  /** Parts that are an `ng-template` directive (Portal): the bridge component renders them and puts nothing in place. */
  template?: (node: ANode & { t: 'part' }, env: Env) => Inst
} = {}

const pendingAutoFocus: HTMLElement[] = []

function focusPending() {
  const ready = pendingAutoFocus.filter((element) => element.isConnected)
  pendingAutoFocus.splice(
    0,
    pendingAutoFocus.length,
    ...pendingAutoFocus.filter((element) => !element.isConnected),
  )
  for (const element of ready) {
    element.focus()
  }
}

function create(parent: Node, node: ANode, env: Env, before: Node | null): Inst {
  switch (node.t) {
    case 'text': {
      const inst = new TextInst(node)
      parent.insertBefore(inst.dom, before)
      return inst
    }
    case 'part':
      if (node.def.validity) {
        const inst = customParts.validity!(node, env)
        parent.insertBefore(inst.element, before)
        return inst
      }
      if (node.def.template) {
        return customParts.template!(node, env)
      }
      if (node.def.noElement) {
        const inst = new NoElementInst(node as ANode & { t: 'part' }, env, () => parent)
        inst.start(before)
        return inst
      }
    // falls through
    case 'el': {
      const inst =
        node.t === 'el'
          ? new ElInst(node, env)
          : new (node.def.inst ?? PartInst)(node as ANode & { t: 'part' }, env)
      // A template creates an element's directives before its view is inserted into the document.
      inst.init()
      parent.insertBefore(inst.element, before)
      // React focuses an `autoFocus` element when it mounts: in a subtree built detached, once the
      // subtree is in the document.
      if (node.props.autoFocus) {
        pendingAutoFocus.push(inst.element)
      }
      if (inst.element.isConnected) {
        focusPending()
      }
      return inst
    }
    case 'frag': {
      const inst = new FragInst(node, env, () => parent)
      inst.init(before)
      return inst
    }
    case 'empty':
      return new EmptyInst(node)
    case 'host': {
      const inst = new HostInst(node, env, () => parent)
      inst.render(before)
      return inst
    }
  }
}

/** Makes `parent` hold exactly `next` (before `endBefore`), reusing instances of the same kind (by key, else by position). */
export function reconcile(
  parent: Node,
  old: Inst[],
  next: ANode[],
  env: Env,
  endBefore: Node | null,
): Inst[] {
  // A directive can have moved its children (Menu.Viewport, into its current container), anchors
  // included: the list stays where they are.
  const target =
    endBefore?.parentNode ??
    old.flatMap((inst) => inst.nodes()).find((node) => node.parentNode)?.parentNode ??
    parent
  const items = flatten(next)
  const byKey = new Map<unknown, Inst>()
  for (const inst of old) {
    const key = (inst.node as any).key
    if (key != null) {
      byKey.set(key, inst)
    }
  }
  const unkeyed = old.filter((inst) => (inst.node as any).key == null)
  let nextUnkeyed = 0
  const used = new Set<Inst>()
  const result: (Inst | undefined)[] = items.map((node) => {
    const key = (node as any).key
    let inst: Inst | undefined
    if (key != null) {
      inst = byKey.get(key)
    } else {
      // Counted among the unkeyed: an array child is flattened into its siblings, and its length
      // must not move what follows it.
      inst = unkeyed[nextUnkeyed]
      nextUnkeyed += 1
    }
    if (inst && !used.has(inst) && sameKind(inst, node)) {
      used.add(inst)
      inst.patch(node)
      return inst
    }
    return undefined
  })
  for (const inst of old) {
    if (!used.has(inst)) {
      inst.destroy()
    }
  }
  // Create in document order (effects of earlier siblings must run first, as in React), before the
  // next instance kept, as a template inserts at its anchor: the pass below then moves none of the
  // kept ones (moving a focused popup would blur it).
  for (let index = 0; index < items.length; index += 1) {
    if (!result[index]) {
      const kept = result
        .slice(index + 1)
        .find((inst) => inst && used.has(inst))
        ?.nodes()
        .find((node) => node.parentNode === target)
      result[index] = create(target, items[index], env, kept ?? endBefore)
    }
  }
  // Place from the end so every instance knows what follows it. Nodes this list does not own (the
  // focus guards around a popup) are stepped over: moving a popup in place would blur its content.
  const owned = new Set(result.flatMap((inst) => inst!.nodes()))
  const nextOwned = (node: Node) => {
    let sibling = node.nextSibling
    while (sibling && sibling !== endBefore && !owned.has(sibling)) {
      sibling = sibling.nextSibling
    }
    return sibling
  }
  let before: Node | null = endBefore
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const nodes = result[index]!.nodes()
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const node = nodes[i]
      if (node.parentNode !== target || nextOwned(node) !== before) {
        target.insertBefore(node, before)
      }
      before = node
    }
  }
  return result as Inst[]
}

/** Renders the neutral elements a part's content can hold (the labels of `items`); set by the adapter. */
export const contentHooks: { renderer?: ContentRenderer } = {}

export async function createEnv(
  providers: Provider[] = [],
): Promise<Pick<Env, 'app' | 'injector'>> {
  const app = await createApplication({
    providers: [
      ...providers,
      provideZonelessChangeDetection(),
      // Otherwise a development-mode browser app schedules an image scan 200 ms after it starts,
      // a timer the suites that count pending timers would see.
      {
        provide: IMAGE_CONFIG,
        useValue: { disableImageSizeWarning: true, disableImageLazyLoadWarning: true },
      },
      {
        provide: CONTENT_RENDERER,
        useValue: {
          render: (host, content, injector) =>
            contentHooks.renderer!.render(host, content, injector),
          clear: (host) => contentHooks.renderer!.clear(host),
        } satisfies ContentRenderer,
      },
    ],
  })
  return { app, injector: app.injector }
}
