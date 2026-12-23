/**
 * Server rendering and hydration in one test run: `renderOnServer` renders the server copy of a
 * component (imported with `?bnssr`, see `serverGraph.mts`) with `render` from `svelte/server`,
 * and `hydrateOnClient` hydrates that markup with the client component.
 */
import { flushSync, hydrate, mount, tick, unmount } from 'svelte'
import type { Component } from 'svelte'
import { render } from 'svelte/server'
import { afterEach } from 'vitest'

// Its docs ask for it: a static Indicator adds a line to the List once it shows, and is measured again.
const indicatorStyle = document.createElement('style')
indicatorStyle.textContent = '[data-slot="section-nav-indicator"] { position: absolute }'
document.head.append(indicatorStyle)

/**
 * Globals a server has no equivalent of. They are removed while the server copy renders, so a
 * part that reads the DOM during a server render throws as it would in Node.
 */
const BROWSER_GLOBALS = [
  'window',
  'document',
  'self',
  'location',
  'getComputedStyle',
  'matchMedia',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'customElements',
  'localStorage',
  'sessionStorage',
  'HTMLElement',
  'Element',
  'Node',
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
]

function withoutBrowserGlobals<T>(callback: () => T): T {
  const saved = new Map<string, PropertyDescriptor>()
  for (const key of BROWSER_GLOBALS) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    if (descriptor?.configurable) {
      saved.set(key, descriptor)
      delete (globalThis as Record<string, unknown>)[key]
    }
  }
  try {
    return callback()
  } finally {
    for (const [key, descriptor] of saved) {
      Object.defineProperty(globalThis, key, descriptor)
    }
  }
}

export interface ServerRenderOptions {
  /** Keep the browser globals while rendering, as upstream's `renderToString` in jsdom does. */
  withBrowserGlobals?: boolean
}

/** `render` from `svelte/server`; the body is what a server sends inside the page. */
export function renderOnServer(
  component: Component<any>,
  props: Record<string, unknown> = {},
  options: ServerRenderOptions = {},
): string {
  const run = () => render(component, { props }).body
  return options.withBrowserGlobals ? run() : withoutBrowserGlobals(run)
}

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

/**
 * Collects what Svelte logs while `callback` runs (`hydration_mismatch`, `hydration_html_changed`
 * and the other warnings), and anything else logged as an error.
 */
async function collectLogs(callback: () => unknown) {
  const messages: string[] = []
  const original = { warn: console.warn, error: console.error }
  console.warn = (...args: unknown[]) => {
    messages.push(args.map(String).join(' '))
  }
  console.error = console.warn
  try {
    await callback()
  } finally {
    console.warn = original.warn
    console.error = original.error
  }
  return messages
}

async function settle() {
  flushSync()
  await tick()
  await tick()
}

export interface Hydrated {
  container: HTMLElement
  /** The container's markup right after `hydrate()`, before effects run. */
  hydratedHtml: string
  /** What Svelte logged while hydrating and in the flushes after it. */
  warnings: string[]
  unmount(): void
}

/** Puts `html` in a connected container and hydrates it with the client component. */
export async function hydrateOnClient(
  component: Component<any>,
  html: string,
  props: Record<string, unknown> = {},
  options: { container?: HTMLElement } = {},
): Promise<Hydrated> {
  const container = options.container ?? document.createElement('div')
  container.innerHTML = html
  if (!container.isConnected) {
    document.body.append(container)
  }
  let app: Record<string, any> | undefined
  let hydratedHtml = ''
  const warnings = await collectLogs(async () => {
    app = hydrate(component, { target: container, props })
    hydratedHtml = container.innerHTML
    await settle()
  })
  let done = false
  const cleanup = () => {
    if (!done) {
      done = true
      if (app) {
        unmount(app)
      }
      container.remove()
    }
  }
  cleanups.push(cleanup)
  return { container, hydratedHtml, warnings, unmount: cleanup }
}

/** A client-only render, settled. */
export async function mountOnClient(
  component: Component<any>,
  props: Record<string, unknown> = {},
) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  await settle()
  let done = false
  const cleanup = () => {
    if (!done) {
      done = true
      unmount(app)
      container.remove()
    }
  }
  cleanups.push(cleanup)
  return { container, unmount: cleanup }
}

// The adapter's ids (`base-ui-s1`, `base-ui-c2-3`) and an example's own `$props.id()` (`s1`, `c2`),
// with any repeated prefix (`base-ui-base-ui-s1-2`), as whole tokens, so `docs1` is left as it is.
// A Slider thumb's id ends in its part's `$props.id()` (`base-ui-s1-thumb-s2`).
const GENERATED_ID = /(?:(?<![\w-])|(?<=-thumb-))((?:base-ui-)*)[cs]\d+(?=$|[\s-])/g
// A Drill-down Menu Level without an id of its own gets one from `generateId` when it mounts.
const MOUNTED_ID = /(?<![\w-])(drill-down-menu-level-)\w*-\d+(?=$|\s)/g

function describeNode(node: Node): string {
  if (node.nodeType === 3) {
    return (node.nodeValue ?? '').replace(/\s+/g, ' ')
  }
  if (node.nodeType !== 1) {
    return ''
  }
  const element = node as HTMLElement
  const tag = element.tagName.toLowerCase()
  const attributes: string[] = []
  for (const { name, value } of Array.from(element.attributes)) {
    if (name === 'style') {
      const declarations: string[] = []
      for (let index = 0; index < element.style.length; index += 1) {
        const property = element.style[index]
        declarations.push(`${property}: ${element.style.getPropertyValue(property)}`)
      }
      // A style whose declarations jsdom does not know (`touch-action`) reads as empty.
      if (declarations.length) {
        attributes.push(`style="${declarations.sort().join('; ')}"`)
      }
    } else if (
      (name !== 'value' && name !== 'checked') ||
      (tag !== 'input' && tag !== 'textarea')
    ) {
      const text = value.replace(GENERATED_ID, '$1<id>').replace(MOUNTED_ID, '$1<id>')
      attributes.push(`${name}="${text}"`)
    }
  }
  if (tag === 'input' || tag === 'textarea') {
    const control = element as HTMLInputElement
    attributes.push(`.value="${control.value}"`)
    if (tag === 'input') {
      attributes.push(`.checked=${control.checked}`)
    }
  }
  attributes.sort()
  const children =
    tag === 'textarea' ? '' : Array.from(element.childNodes).map(describeNode).join('')
  return `<${[tag, ...attributes].join(' ')}>${children}</${tag}>`
}

/**
 * The rendered tree of a container, to compare a hydration with a client-only render: comments
 * (Svelte's markers) are left out, generated ids (`$props.id()`: `s<n>` on the server, `c<n>` in
 * the client) are replaced, a `style` attribute is read as its declarations, and a text control
 * is read by its `value` and `checked` properties (the server writes the attributes, the client the
 * properties).
 */
export function describeTree(container: Element) {
  return Array.from(container.childNodes).map(describeNode).join('').replace(/\s+/g, ' ').trim()
}

/** Markup without a textarea's text, which Svelte clears as it hydrates one with a `value`: `describeTree` reads the value. */
const withoutTextareaText = (html: string) =>
  html.replace(/(<textarea[^>]*>)[^<]*(?=<\/textarea>)/g, '$1')

export interface ServerRenderingReport {
  /** Two server renders of the same props give the same markup. */
  deterministic: boolean
  /**
   * The hydration leaves the markup the browser parsed from the server untouched (compared with
   * the markers), so the client's first render is the server's.
   */
  hydrationKeepsServerMarkup: boolean
  /** What Svelte logged while hydrating. */
  warnings: string[]
  /** After effects, the hydrated tree is the tree a client-only render shows. */
  settlesLikeClientRender: boolean
}

export interface ServerRenderingResult {
  report: ServerRenderingReport
  html: string
  parsedHtml: string
  hydratedHtml: string
  hydratedTree: string
  clientTree: string
}

/** Server renders, hydrates and client renders a component, and compares the three. */
export async function checkServerRendering(
  server: Component<any>,
  client: Component<any>,
  props: Record<string, unknown> = {},
): Promise<ServerRenderingResult> {
  const html = renderOnServer(server, props)
  const deterministic = renderOnServer(server, props) === html
  // A first client render warms the browser's caches (an image the tree loads), so the two renders
  // compared below find the same resources ready.
  ;(await mountOnClient(client, props)).unmount()
  // One tree in the document at a time; a popup's portal is in the body, outside the container.
  const clientRender = await mountOnClient(client, props)
  const clientTree = describeTree(document.body)
  clientRender.unmount()
  const parser = document.createElement('div')
  parser.innerHTML = html
  // Svelte keeps an early event of an `<img>` with spread props in these, and hydrating takes them off.
  const parsedHtml = withoutTextareaText(parser.innerHTML).replace(
    / on(?:load|error)="this\.__e=event"/g,
    '',
  )
  const hydrated = await hydrateOnClient(client, html, props)
  const hydratedTree = describeTree(document.body)
  // jsdom has no `inert` property, so Svelte writes `inert: true` as `inert="true"` where a browser
  // sets the property (`inert=""`, what the server writes).
  const keptHtml = withoutTextareaText(hydrated.hydratedHtml)
  const hydratedHtml =
    'inert' in HTMLElement.prototype ? keptHtml : keptHtml.replace(/ inert="true"/g, ' inert=""')
  return {
    report: {
      deterministic,
      hydrationKeepsServerMarkup: hydratedHtml === parsedHtml,
      warnings: hydrated.warnings,
      settlesLikeClientRender: hydratedTree === clientTree,
    },
    html,
    parsedHtml,
    hydratedHtml,
    hydratedTree,
    clientTree,
  }
}

export const PASSING_REPORT: ServerRenderingReport = {
  deterministic: true,
  hydrationKeepsServerMarkup: true,
  warnings: [],
  settlesLikeClientRender: true,
}
