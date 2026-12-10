/**
 * A part that renders a list from data (a Cascader's columns and their items, a JSON Tree View's
 * rows): a copy of its `<template>` per entry, else of its default markup, kept by key so a
 * focused element stays, in the order of the entries, after the template. The copies a server
 * template holds are the first render's when they are one per entry.
 */
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

export interface Each<T> {
  /** The entries, read from the view the instance's watch tracks. */
  entries(view: { state: unknown; options: unknown }): readonly T[]
  key(entry: T, index: number): string
  /** Gives a new copy its entry (a property of its part elements). */
  give(nodes: readonly Element[], entry: T, index: number): void
  /** The markup copied when the element has no `<template>` of its own. */
  fallback(document: Document): DocumentFragment
  /** The `<template>` to copy, kept elsewhere (a JSON Tree View Root's, for its Groups). */
  template?: HTMLTemplateElement | undefined
}

/** The element's own `<template>`, or one made of the default markup and added to it. */
export const templateIn = (element: Element) =>
  element.querySelector(':scope > template') as HTMLTemplateElement | null

function templateOf(element: Element, fallback: (document: Document) => DocumentFragment) {
  const own = templateIn(element)
  if (own) return { template: own, made: false }
  const template = element.ownerDocument.createElement('template')
  template.content.append(fallback(element.ownerDocument))
  element.prepend(template)
  return { template, made: true }
}

/** Renders `each` in `element` after every change of the instance; returns the removal. */
export function renderEach<T>(element: Element, instance: AnyInstance, each: Each<T>) {
  const { template, made } = each.template
    ? { template: each.template, made: false }
    : templateOf(element, each.fallback)
  const anchor = template.parentNode === element ? template : null
  const copies = new Map<string, Element[]>()
  const shape = [...template.content.children].map((node) => node.localName)
  // The copies the server wrote (the five's markup of the first entries): taken as they are when
  // they are the entries' copies, else replaced.
  let server: Element[] | undefined = [...element.children].filter(
    (node) => node !== template && shape.includes(node.localName),
  )
  const stop = instance.watch((tracker) => {
    const entries = each.entries(instance.view(tracker))
    const keys = entries.map(each.key)
    if (server) {
      const fits =
        server.length === entries.length * shape.length &&
        server.every((node, index) => node.localName === shape[index % shape.length])
      if (fits)
        keys.forEach((key, index) =>
          copies.set(key, server!.slice(index * shape.length, (index + 1) * shape.length)),
        )
      else for (const node of server) node.remove()
      server = undefined
    }
    const kept = new Set(keys)
    for (const [key, nodes] of copies)
      if (!kept.has(key)) {
        for (const node of nodes) node.remove()
        copies.delete(key)
      }
    let previous: Element | null = anchor
    entries.forEach((entry, index) => {
      const key = keys[index]
      let nodes = copies.get(key)
      if (!nodes) {
        nodes = [...element.ownerDocument.importNode(template.content, true).children]
        copies.set(key, nodes)
      }
      each.give(nodes, entry, index)
      for (const node of nodes) {
        if (previous) {
          if (previous.nextElementSibling !== node) previous.after(node)
        } else if (element.firstElementChild !== node) element.prepend(node)
        previous = node
      }
    })
  })
  return () => {
    stop()
    for (const nodes of copies.values()) for (const node of nodes) node.remove()
    if (made) template.remove()
  }
}

/** The elements `tags` in `nodes` and inside them, outside a nested `<template>`'s content. */
export function partsIn(nodes: readonly Element[], tags: readonly string[]) {
  const selector = tags.join(',')
  return nodes.flatMap((node) => [
    ...(node.matches(selector) ? [node] : []),
    ...node.querySelectorAll(selector),
  ]) as (HTMLElement & Record<string, unknown>)[]
}

const objectKeys = new WeakMap<object, string>()
let lastKey = 0

/** A string for a value as a key: an object's own, else its type and text. */
export function valueKey(value: unknown) {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null)
    return `${typeof value}:${String(value)}`
  let key = objectKeys.get(value)
  if (!key) objectKeys.set(value, (key = `object:${(lastKey += 1)}`))
  return key
}
