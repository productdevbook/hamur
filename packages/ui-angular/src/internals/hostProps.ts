import { DestroyRef, effect, inject, untracked } from '@angular/core'
import {
  ATTRIBUTE_NAMES,
  getStateAttributes,
  makeEventPreventable,
  mergeClassNames,
  mergeProps,
} from '@hamur/ui-core'
import type { Props, PropsInput, StateAttributesMapping } from '@hamur/ui-core'
import { BOOLEAN_ATTRIBUTES, applyProps, createAppliedProps, removeListeners } from './applyProps'
import type { AppliedProps } from './applyProps'
import { SSR_STATE } from './ssr'

export type ClassNameInput<State> =
  | string
  | ((state: State) => string | undefined)
  | undefined
  | null
export type StyleInput<State> =
  | ((state: State) => Record<string, string | number | undefined> | undefined)
  | undefined
  | null

/** Marks where the consumer's own attributes merge into `props`. Defaults to the end. */
export const ATTRS: unique symbol = Symbol('attrs')

export interface HostPropsOptions<State> {
  element: HTMLElement
  state: () => State
  mapping?: StateAttributesMapping<State> | undefined
  /** Inputs merged after the state attributes, in order. A function receives what came before. */
  props: () => (PropsInput | typeof ATTRS)[]
  className?: (() => ClassNameInput<State>) | undefined
  style?: (() => StyleInput<State>) | undefined
  /**
   * Event types the part handles. A marker listener is installed for each before the template's own
   * listeners run, so a consumer's `(click)` handler can call `event.preventBaseUIHandler()`.
   */
  events?: readonly string[] | undefined
  /**
   * The directive instance: attributes the consumer wrote statically on the element are read once
   * (except those named like one of its inputs) and merge like upstream's remaining props, so they
   * override the built-in ones.
   */
  owner?: object | undefined
  /**
   * The attribute that matched the directive (`hamurSwitchRoot`). Upstream renders no such
   * attribute, so it is removed. Attributes named like an input are removed too: the part writes
   * the ones upstream renders (a `disabled` fieldset) from the input.
   */
  selector?: string | readonly string[] | undefined
  /**
   * Attributes the part reads from an input with that attribute name (`aria-label`) or writes
   * itself (`id`), not from the template: removed like those named like an input. While hydrating,
   * one the server's part wrote stays where it is and is written again, so the attribute order of
   * the server markup is kept.
   */
  ownAttributes?: readonly string[] | undefined
}

export interface HostProps {
  /** The value of an attribute the consumer wrote in the template. */
  externalAttribute(name: string): string | null
  applied: ReturnType<typeof createAppliedProps>
}

/**
 * Merges a part's props with `mergeProps` (the function the other adapters use) and writes them to
 * the element whenever the signals they read change. Call from a constructor.
 */
export function useHostProps<State extends Record<string, any>>(
  options: HostPropsOptions<State>,
): HostProps {
  const {
    element,
    state,
    mapping,
    props,
    className,
    style,
    events = [],
    owner,
    selector,
    ownAttributes = [],
  } = options
  const applied = createAppliedProps()
  // The first part of an application created while hydrating restores the server DOM.
  const template = inject(SSR_STATE).registerPart(element, applied)
  const attributeNames = template.names
  registerApplied(element, applied)

  markEventsPreventable(element.ownerDocument, events)

  // While hydrating, an input's attribute the server's part wrote again stays where it is: the
  // part writes it again, or removes it as it removes any it no longer writes.
  const external = readExternalAttributes(
    element,
    attributeNames,
    owner,
    selector,
    ownAttributes,
    applied.attributes,
  )
  // Angular writes a template's attribute bindings (`[attr.aria-label]`) after the constructors
  // and before the view's effects run, so they are found on the first read from an effect.
  const readExternal = (): Props => {
    template.bound ??= readBoundAttributeNames(element, attributeNames, owner, ownAttributes)
    const bound = template.bound
    if (bound.length === 0) {
      return external
    }
    const out: Props = { ...external }
    for (const name of bound) {
      const value = element.getAttribute(name)
      if (value != null) {
        out[REVERSE_NAMES[name] ?? name] = toPropValue(name, value)
      }
    }
    return out
  }
  const externalAttribute = (name: string) => readExternal()[REVERSE_NAMES[name] ?? name] ?? null

  effect(() => {
    // Merging reads signals (function inputs read the Field's ids), so it is tracked.
    const current = state()
    const inputs = props()
    const ordered = inputs.includes(ATTRS) ? inputs : [...inputs, ATTRS]
    const attrs = readExternal()
    const merged: Props = mergeProps(
      getStateAttributes(current, mapping),
      ...ordered.map((input) => (input === ATTRS ? attrs : (input as PropsInput))),
    )
    const userClass = className?.()
    const userStyle = style?.()
    untracked(() => {
      const resolvedClass = typeof userClass === 'function' ? userClass(current) : userClass
      const resolvedStyle = typeof userStyle === 'function' ? userStyle(current) : userStyle
      merged.className = mergeClassNames(merged.className, resolvedClass ?? undefined)
      merged.style = { ...merged.style, ...resolvedStyle }
      applyProps(element, merged, applied)
    })
  })

  inject(DestroyRef).onDestroy(() => {
    removeListeners(element, applied)
    const parts = partsByElement.get(element)
    parts?.splice(parts.indexOf(applied), 1)
  })

  return { externalAttribute, applied }
}

const REVERSE_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(ATTRIBUTE_NAMES)
    .filter(([, name]) => !name.startsWith('^'))
    .map(([prop, name]) => [name, prop]),
)

/** Attributes written in the template, by their neutral names. */
function readExternalAttributes(
  element: HTMLElement,
  attributeNames: readonly string[],
  owner: object | undefined,
  selectors: string | readonly string[] | undefined,
  ownAttributes: readonly string[],
  keep: ReadonlySet<string>,
): Props {
  const selectorNames = [selectors ?? []].flat().map((name) => name.toLowerCase())
  const own = new Set(owner ? Object.keys(owner).map((key) => key.toLowerCase()) : [])
  for (const name of ownAttributes) {
    own.add(name)
  }
  const out: Props = {}
  const removed: string[] = []
  for (const name of attributeNames) {
    if (
      name === 'class' ||
      name === 'style' ||
      name.startsWith('ng-') ||
      name.startsWith('_ng') ||
      selectorNames.includes(name.toLowerCase()) ||
      own.has(name)
    ) {
      if (own.has(name) && name !== 'class' && name !== 'style' && !keep.has(name)) {
        removed.push(name)
      }
      continue
    }
    out[REVERSE_NAMES[name] ?? name] = toPropValue(name, element.getAttribute(name))
  }
  // After the loop: `getAttributeNames` is a snapshot, but the removal is clearer once reading is done.
  for (const name of removed) {
    element.removeAttribute(name)
  }
  // An SVG element keeps the case of its attribute names (`hamurSignaturePadStrokes`).
  for (const name of attributeNames) {
    if (selectorNames.includes(name.toLowerCase())) {
      element.removeAttribute(name)
    }
  }
  for (const name of selectorNames) {
    element.removeAttribute(name)
  }
  // Two parts on one element (`hamurAutocompleteInput hamurTagsInputInput`): the one created first
  // read the other's selector, and the attributes named like its inputs, as the consumer's
  // attributes, and would write them back.
  const earlier = externalsByElement.get(element) ?? []
  const inputNames = [
    ...ownAttributes,
    ...Object.keys((owner?.constructor as { ɵdir?: { inputs?: object } })?.ɵdir?.inputs ?? {}),
  ]
    .map((name) => name.toLowerCase())
    .filter((name) => attributeNames.includes(name))
  for (const props of earlier) {
    for (const name of selectorNames) {
      delete props[REVERSE_NAMES[name] ?? name]
    }
    for (const name of inputNames) {
      delete props[REVERSE_NAMES[name] ?? name]
    }
  }
  earlier.push(out)
  externalsByElement.set(element, earlier)
  return out
}

const externalsByElement = new WeakMap<Element, Props[]>()

/** A part created later took these attributes off the element: the parts before it do not write them back. */
export function forgetExternalAttributes(element: Element, names: readonly string[]) {
  for (const props of externalsByElement.get(element) ?? []) {
    for (const name of names) delete props[REVERSE_NAMES[name] ?? name]
  }
}

function toPropValue(name: string, value: string | null) {
  // A boolean attribute written as `required` or `required=""` is true.
  return BOOLEAN_ATTRIBUTES.has(name) && (value === '' || value === name) ? true : value
}

const partsByElement = new WeakMap<Element, AppliedProps[]>()

function registerApplied(element: Element, applied: AppliedProps) {
  const list = partsByElement.get(element) ?? []
  list.push(applied)
  partsByElement.set(element, list)
}

function writtenByParts(element: Element, name: string) {
  return partsByElement.get(element)?.some((applied) => applied.attributes.has(name)) ?? false
}

/** The attributes the template's bindings wrote after the constructor read the static ones. */
function readBoundAttributeNames(
  element: HTMLElement,
  attributeNames: readonly string[],
  owner: object | undefined,
  ownAttributes: readonly string[],
): string[] {
  const own = new Set(owner ? Object.keys(owner).map((key) => key.toLowerCase()) : [])
  return element
    .getAttributeNames()
    .filter(
      (name) =>
        name !== 'class' &&
        name !== 'style' &&
        !name.startsWith('ng-') &&
        !name.startsWith('_ng') &&
        !attributeNames.includes(name) &&
        !own.has(name) &&
        !ownAttributes.includes(name) &&
        !writtenByParts(element, name),
    )
}

function markPreventable(event: Event) {
  makeEventPreventable(event)
}

const markedTypes = new WeakMap<Document, Set<string>>()

/**
 * Makes the events a part handles preventable before the consumer's template listeners on the
 * element see them, so they can call `preventBaseUIHandler` ahead of the part's own handler. One
 * capturing listener per type on the document runs before every listener on the target, so a
 * part does not add one of its own (seven per Switch before).
 */
function markEventsPreventable(doc: Document, events: readonly string[]) {
  let types = markedTypes.get(doc)
  if (!types) {
    types = new Set()
    markedTypes.set(doc, types)
  }
  for (const type of events) {
    if (!types.has(type)) {
      types.add(type)
      doc.addEventListener(type, markPreventable, true)
    }
  }
}
