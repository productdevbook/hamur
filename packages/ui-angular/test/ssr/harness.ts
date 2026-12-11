/**
 * Server rendering with `@angular/platform-server` and hydration with `provideClientHydration`,
 * for tests. The server renders into its own (domino) document; the client is the test's document.
 */
import {
  afterNextRender,
  APP_ID,
  inject,
  Injector,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core'
import type { ApplicationRef, Type } from '@angular/core'
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser'
import { provideServerRendering, renderApplication } from '@angular/platform-server'
import { vi } from 'vitest'
import { restoreFromDocument } from '../../src/internals/ssr'

const describe = (value: unknown) =>
  value instanceof Error && process.env.SSR_STACKS ? (value.stack ?? String(value)) : String(value)

const record =
  (messages: string[], kind: string) =>
  (...args: unknown[]) => {
    messages.push(`${kind}: ${args.map(describe).join(' ')}`)
  }

/**
 * What a browser (and jsdom) has and Node does not. The server renders without them, as it does
 * in Node, so code that reaches for the page's `document` or an observer fails here too.
 */
const BROWSER_GLOBALS = [
  'window',
  'self',
  'document',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'matchMedia',
  'getComputedStyle',
  'DOMParser',
  'CSS',
  'innerWidth',
  'innerHeight',
  'screen',
  'visualViewport',
]

function hideBrowserGlobals() {
  const saved: [string, PropertyDescriptor][] = []
  if (typeof document !== 'undefined') {
    for (const name of BROWSER_GLOBALS) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, name)
      if (descriptor?.configurable) {
        saved.push([name, descriptor])
        delete (globalThis as Record<string, unknown>)[name]
      }
    }
  }
  return {
    restore() {
      for (const [name, descriptor] of saved) {
        Object.defineProperty(globalThis, name, descriptor)
      }
    },
  }
}

const serverDocument = (selector: string) =>
  `<html><head></head><body><${selector}></${selector}></body></html>`

export interface ServerRendered {
  /** The HTML document. */
  html: string
  /** The console errors and warnings logged while rendering. */
  messages: string[]
}

/**
 * Renders `root` (selector `app-root`) on the server. The server platform sets the DOM types of
 * its own document as globals (`Element`, `Event`, ...); in a test that has a document of its own
 * they are put back afterwards.
 */
export async function serverRender(
  root: Type<unknown>,
  appId?: string,
  selector = 'app-root',
): Promise<ServerRendered> {
  // The browser globals are hidden while the server renders: let what a client render started
  // (a popup's async positioning) finish first.
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
  const globals = Object.getOwnPropertyDescriptors(globalThis)
  const hidden = hideBrowserGlobals()
  const messages: string[] = []
  const error = vi.spyOn(console, 'error').mockImplementation(record(messages, 'error'))
  const warn = vi.spyOn(console, 'warn').mockImplementation(record(messages, 'warn'))
  try {
    const html = await renderApplication(
      (context) =>
        bootstrapApplication(
          root,
          {
            providers: [
              provideZonelessChangeDetection(),
              provideClientHydration(),
              provideServerRendering(),
              ...(appId ? [{ provide: APP_ID, useValue: appId }] : []),
            ],
          },
          context,
        ),
      { document: serverDocument(selector), url: '/' },
    )
    return { html, messages }
  } finally {
    error.mockRestore()
    warn.mockRestore()
    hidden.restore()
    // `provideServerRendering` sets it for the process and nothing unsets it.
    ;(globalThis as { ngServerMode?: boolean }).ngServerMode = undefined
    if (typeof document !== 'undefined') {
      for (const [key, descriptor] of Object.entries(globals)) {
        const current = Object.getOwnPropertyDescriptor(globalThis, key)
        if (current && descriptor.configurable && current.value !== descriptor.value) {
          Object.defineProperty(globalThis, key, descriptor)
        }
      }
    }
  }
}

/** The markup of the application element, without what Angular adds for hydration. */
export function appMarkup(html: string) {
  const start = html.indexOf('<app-root')
  const end = html.lastIndexOf('</app-root>')
  const inner = html.slice(html.indexOf('>', start) + 1, end)
  return stripHydrationMarkers(inner)
}

/**
 * An element's style declarations as the document's CSS parser reads them, in name order: the
 * server's DOM writes `border: 0` where a browser's writes `border: 0px`, and a client that writes
 * a style again writes its declarations in its own order.
 */
function sortedStyle(element: Element) {
  const { style } = element as HTMLElement
  return Array.from(style, (name) => {
    const priority = style.getPropertyPriority(name)
    return `${name}: ${style.getPropertyValue(name)}${priority ? ` !${priority}` : ''};`
  })
    .sort()
    .join(' ')
}

/**
 * Markup as the document has it, so two DOMs compare equal when they have the same nodes,
 * attributes and style declarations: attributes in name order, and each `style` attribute as
 * `sortedStyle` reads it. The `jsaction` attribute of Angular's event replay is left out: the
 * server writes it for an element with a template or host listener, a client render does not.
 */
export function normalizeMarkup(markup: string) {
  const template = document.createElement('template')
  template.innerHTML = markup
  for (const element of Array.from(template.content.querySelectorAll('*'))) {
    element.removeAttribute('jsaction')
    const attributes = Array.from(element.attributes).map((attribute) => [
      attribute.name,
      attribute.value,
    ])
    for (const [name] of attributes) {
      element.removeAttribute(name)
    }
    attributes.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    for (const [name, value] of attributes) {
      element.setAttribute(name, value)
      if (name === 'style') {
        const style = sortedStyle(element)
        if (style) {
          element.setAttribute('style', style)
        } else {
          element.removeAttribute('style')
        }
      }
    }
  }
  return template.innerHTML
}

/**
 * Markup with each `style` attribute as `sortedStyle` reads it and nothing else changed, so a
 * style the client writes again compares equal to the server's.
 */
export function normalizeStyles(markup: string) {
  const template = document.createElement('template')
  template.innerHTML = markup
  for (const element of Array.from(template.content.querySelectorAll('[style]'))) {
    element.setAttribute('style', sortedStyle(element))
  }
  return template.innerHTML
}

/** Angular's text node separators (`ngtns`, empty text `ngetn`) and the `ngh` attributes. */
export function stripHydrationMarkers(markup: string) {
  return markup
    .replace(/<!--ngtns-->/g, '')
    .replace(/<!--ngetn-->/g, '')
    .replace(/ ngh="[^"]*"/g, '')
}

export interface Hydrated {
  app: ApplicationRef
  /** The application element's markup when the hydrating render is done, before `afterNextRender`. */
  firstRender: string
  /** The console errors and warnings logged while hydrating. */
  messages: string[]
  /** Angular's hydration statistics (`Angular hydrated N component(s) and M node(s)`). */
  stats: string | undefined
  destroy(): void
}

/** Puts the server HTML in the document, as the browser has it once it parsed the page. */
export function putServerHtml(html: string) {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  document.head.innerHTML = parsed.head.innerHTML
  document.body.innerHTML = parsed.body.innerHTML
}

/**
 * Bootstraps `root` with hydration over the server HTML, which this puts in the document unless
 * `html` is null (it is there already).
 */
export async function hydrate(
  root: Type<unknown>,
  html: string | null,
  beforeHydration?: () => void,
  appId?: string,
): Promise<Hydrated> {
  if (html !== null) {
    putServerHtml(html)
  }
  restoreFromDocument(document)
  beforeHydration?.()
  const messages: string[] = []
  let stats: string | undefined
  const error = vi.spyOn(console, 'error').mockImplementation(record(messages, 'error'))
  const warn = vi.spyOn(console, 'warn').mockImplementation(record(messages, 'warn'))
  const log = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    const text = args.map(String).join(' ')
    if (text.startsWith('Angular hydrated')) {
      stats = text
    }
  })
  let firstRender = ''
  let app: ApplicationRef
  try {
    app = await bootstrapApplication(root, {
      providers: [
        provideZonelessChangeDetection(),
        provideClientHydration(),
        ...(appId ? [{ provide: APP_ID, useValue: appId }] : []),
        provideAppInitializer(() => {
          // Registered before any part's: runs first once the hydrating render is done.
          afterNextRender(
            {
              earlyRead: () => {
                firstRender = stripHydrationMarkers(
                  document.querySelector('app-root')?.innerHTML ?? '',
                )
              },
            },
            { injector: inject(Injector) },
          )
        }),
      ],
    })
    await app.whenStable()
  } finally {
    error.mockRestore()
    warn.mockRestore()
    log.mockRestore()
  }
  return {
    app,
    firstRender,
    messages,
    stats,
    destroy() {
      app.destroy()
      document.body.innerHTML = ''
      document.head.innerHTML = ''
    },
  }
}

/** Renders `root` on the client only, for the markup a client render gives. */
export async function clientRender(root: Type<unknown>) {
  document.head.innerHTML = ''
  document.body.innerHTML = '<app-root></app-root>'
  const app = await bootstrapApplication(root, { providers: [provideZonelessChangeDetection()] })
  await app.whenStable()
  // A part that entered carries `data-starting-style` until the next frame.
  await new Promise((resolve) => setTimeout(resolve, 50))
  const markup = document.querySelector('app-root')!.innerHTML
  app.destroy()
  document.body.innerHTML = ''
  return markup
}
