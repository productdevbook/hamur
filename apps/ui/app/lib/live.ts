/**
 * What the component page (Main3 board, BN-334) needs beyond the data: the package as the page
 * writes it, the props that let the preview read its Root's state, the readout of that state and
 * the part tree for Anatomy. No transform and no popup container: an example's popups portal into
 * the document as upstream's do. Nothing here names a part or a prop.
 */
import { COPY_SCOPE } from '../../../ui-showcase/src/site'
import {
  defaultValue,
  elementOf,
  hasProp,
  partTitle,
  propName,
  type ComponentData,
  type Fw,
  type PartData,
} from './data'
import type { PartProps } from './play'
import { addToAngular } from './source'

export const NAMED_SCOPE = '@hamur'
export const NAME = 'hamur'
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** An `href` or `src` attribute (kept: a link still goes to the real repository or package), or the copy scope. */
const NAMES = new RegExp(`(\\s(?:href|src)="[^"]*")|${escape(`${COPY_SCOPE}/`)}`, 'g')
/** The text or HTML as the page shows it: `@hamur/…` for the copy scope, with the addresses of HTML links left as they are. */
export const named = (text: string) =>
  text.replace(NAMES, (match, attribute?: string) => (attribute ? match : `${NAMED_SCOPE}/`))

/** The boards' order of the five frameworks: React, Vue, Svelte, Solid, Angular. */
const BOARD_ORDER = ['react', 'vue', 'svelte', 'solid', 'angular']
export const byBoardOrder = <T extends { id: string }>(list: T[]) =>
  list.toSorted((a, b) => BOARD_ORDER.indexOf(a.id) - BOARD_ORDER.indexOf(b.id))

/** The outermost part of the example: its tree's first part, else the data's first. */
export const rootOf = (data: ComponentData, tree: { part: string; depth: number }[]) =>
  tree.find((t) => t.depth === 0)?.part ?? data.parts[0]?.name ?? ''

/** What the preview gives the example: a listener on each of the Root's events. */
interface RootPlan {
  props: Record<string, PartProps>
  /** Angular: the example compiled again with the listeners in its template. */
  angular?: (Example: any) => Promise<any>
}

let angularMounts = 0

export function rootPlan(
  data: ComponentData,
  root: string,
  fw: Fw,
  onEvent: (label: string, args: unknown[]) => void,
): RootPlan {
  const part = data.parts.find((p) => p.name === root)
  if (!part) return { props: {} }
  const events = part.props.filter((p) => p.kind === 'event' && hasProp(p, fw))
  if (fw === 'angular') {
    return {
      props: {},
      async angular(Example: any) {
        const meta = Example.__annotations__?.[0]
        if (!meta?.template) return Example
        const { Component } = await import('@angular/core')
        const template = addToAngular(meta.template, data.component, (name) =>
          name !== root
            ? []
            : events.flatMap((ev) => {
                const channel = ev.frameworks.angular
                return channel?.via === 'output'
                  ? [`(${channel.name})="__pageEvent('${propName(ev, fw)}', $event)"`]
                  : []
              }),
        )
        class Page extends Example {
          __pageEvent = (label: string, value: unknown) => onEvent(label, [value])
        }
        // A fresh selector per mount: a second subclass with the example's selector collides (NG0912).
        Component({
          ...meta,
          selector: `${meta?.selector ?? 'page'}-page-${++angularMounts}`,
          template,
        })(Page)
        return Page
      },
    }
  }
  const props: PartProps = {}
  for (const ev of events) {
    const channel = ev.frameworks[fw]
    const label = propName(ev, fw)
    const handler = (...args: unknown[]) => onEvent(label, args)
    if (fw === 'vue' && channel?.via === 'emit') {
      props[`on${channel.name[0].toUpperCase()}${channel.name.slice(1)}`] = handler
    } else if (channel?.via === 'prop' || fw === 'react') {
      props[channel?.name ?? ev.name] = handler
    }
  }
  return { props: { [root]: props } }
}

/**
 * The outermost part's controllable state (`open`, `checked`, `value`): each prop that has a
 * `default…` twin, with its change event and its starting value.
 */
export function statePairs(data: ComponentData, part: string, fw: Fw) {
  const p = data.parts.find((x) => x.name === part)
  if (!p) return []
  const cap = (n: string) => n[0].toUpperCase() + n.slice(1)
  return p.props
    .filter(
      (prop) => prop.kind === 'prop' && p.props.some((x) => x.name === `default${cap(prop.name)}`),
    )
    .map((prop) => {
      const twin = p.props.find((x) => x.name === `default${cap(prop.name)}`)!
      const event = p.props.find(
        (x) => x.kind === 'event' && x.name === `on${cap(prop.name)}Change`,
      )
      return {
        name: prop.frameworks[fw]?.name ?? prop.name,
        key: prop.name,
        event: event ? propName(event, fw) : null,
        initial: defaultValue(twin),
      }
    })
}

/** An event's value for a state: the first argument, or Angular's `{ open, details }` field. */
export function stateValue(args: unknown[], key: string) {
  const first = args[0]
  if (
    first &&
    typeof first === 'object' &&
    !(typeof Event !== 'undefined' && first instanceof Event)
  ) {
    const o = first as Record<string, unknown>
    if (key in o) return o[key]
  }
  return first
}

/** A value as the readout shows it: `true`, `'item-1'`, `null`. */
export function showValue(value: unknown): string {
  if (value === undefined) return 'undefined'
  if (typeof value === 'string') return `'${value}'`
  if (value === null || typeof value !== 'object') return String(value)
  if (Array.isArray(value)) return `[${value.map(showValue).join(', ')}]`
  return '{…}'
}

const VOID = new Set(['input', 'img', 'br', 'hr'])
/** The tag an Angular part goes on: the element it renders, or an `ng-container`. */
const ngTag = (part: PartData | undefined) =>
  (part && elementOf(part)?.match(/^<([\w-]+)/)?.[1]) ?? 'ng-container'

/**
 * Anatomy: the example's part tree in the framework's syntax, then the parts the example leaves
 * out, named in a comment.
 */
export function anatomyCode(data: ComponentData, tree: { part: string; depth: number }[], fw: Fw) {
  const out: string[] = []
  const stack: { depth: number; close: string | null }[] = []
  const closeTo = (depth: number) => {
    while (stack.length && stack[stack.length - 1].depth >= depth) {
      const top = stack.pop()!
      if (top.close) out.push(top.close)
    }
  }
  tree.forEach(({ part, depth }, i) => {
    closeTo(depth)
    const indent = '  '.repeat(depth)
    const hasChildren = (tree[i + 1]?.depth ?? -1) > depth
    if (fw === 'angular') {
      const tag = ngTag(data.parts.find((p) => p.name === part))
      out.push(`${indent}<${tag} ${partTitle(data.component, part, fw)}>`)
      stack.push({ depth, close: VOID.has(tag) ? null : `${indent}</${tag}>` })
      return
    }
    const name = partTitle(data.component, part, fw)
    out.push(hasChildren ? `${indent}<${name}>` : `${indent}<${name} />`)
    stack.push({ depth, close: hasChildren ? `${indent}</${name}>` : null })
  })
  closeTo(0)
  const rest = data.parts.map((p) => p.name).filter((n) => !tree.some((t) => t.part === n))
  if (rest.length) {
    const names = rest.map((n) => partTitle(data.component, n, fw)).join(', ')
    out.push(
      '',
      fw === 'react' || fw === 'solid'
        ? `// Not in this example: ${names}`
        : `<!-- Not in this example: ${names} -->`,
    )
  }
  return out.join('\n')
}

/** The language Shiki highlights a framework's markup in. */
export const markupLang = (fw: Fw) =>
  fw === 'vue' ? 'vue' : fw === 'svelte' || fw === 'angular' ? 'svelte' : 'tsx'
