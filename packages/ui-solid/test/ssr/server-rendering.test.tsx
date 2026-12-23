/**
 * Server rendering and hydration of every Solid part (BN-247). Each composition of
 * `compositions.tsx` (popups closed, and open from the start) renders with `renderToString` of
 * the server build of `@solidjs/web` in the server copy of the package (`?bnssr`, see
 * `serverGraph.mts`), without the browser globals, and hydrates with `hydrate` and the client
 * parts. The checks:
 *
 * - the server renders the same markup twice;
 * - the hydration logs nothing (no key without its server node, no node left unclaimed);
 * - the hydration adopts the server nodes and changes nothing of the markup: no node, attribute or
 *   text changes until the parts' own effects run (upstream's layout effects, after React's
 *   hydration);
 * - once settled, the hydrated page is the page a client-only render settles to.
 *
 * Runs in the `neutral-solid` project, whose client copy of the package is compiled for hydration
 * (the `solid` project's is not).
 */
import { vi } from 'vitest'
import { flush } from 'solid-js'
import { hydrate, render } from '@solidjs/web'
import { compositions } from './compositions'
import { CompositionRoot } from './root'

const serverModule = Object.values(
  import.meta.glob('./server.tsx', { eager: true, query: '?bnssr' }),
)[0] as typeof import('./server')

/**
 * Globals a server has no equivalent of. They are removed while the server copy renders, so a
 * part that reads the DOM during a server render throws as it would in Node (a browser keeps the
 * ones it cannot delete).
 */
const BROWSER_GLOBALS = [
  'window',
  'document',
  'self',
  'location',
  'navigator',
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

/** Runs the page script of a server render; neither jsdom nor `innerHTML` runs inline scripts. */
function installHydrationScript(script: string) {
  // oxlint-disable-next-line no-underscore-dangle
  delete (globalThis as { _$HY?: unknown })._$HY
  // oxlint-disable-next-line no-new-func
  new Function(/<script[^>]*>([\s\S]*)<\/script>/.exec(script)![1])()
}

// Two frames, so measured styles (a backdrop's cutout, a positioner) settle in a browser too.
async function settle() {
  for (let frame = 0; frame < 2; frame += 1) {
    flush()
    // oxlint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0))
    })
  }
  const media = Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio'))
  // A media element reports its source as loaded or failed from a network request, which a loaded
  // machine answers after the frames above; the page is settled once every element has answered.
  for (
    let wait = 0;
    wait < 300 && media.some((element) => !element.error && element.readyState === 0);
    wait += 1
  ) {
    // oxlint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
  }
  flush()
  await new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0))
  })
  flush()
}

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

/**
 * The elements of the page, one line each, for a comparison that is independent of how ids were
 * generated. A control's value and check are read from its properties: the server writes them as
 * attributes, a client render as properties. A style is read from the declarations the DOM
 * applied (jsdom drops the ones it does not know, such as `-webkit-touch-callout`).
 */
function describePage() {
  const ids = new Map<string, string>()
  const id = (value: string) =>
    value.replace(/base-ui-[\w-]+/g, (match) => {
      if (!ids.has(match)) {
        ids.set(match, `base-ui-<${ids.size}>`)
      }
      return ids.get(match)!
    })
  const lines: string[] = []
  const describe = (node: Node, depth: number) => {
    const indent = '  '.repeat(depth)
    if (node.nodeType === 3) {
      const text = (node.nodeValue ?? '').replace(/\s+/g, ' ')
      if (text.trim()) {
        lines.push(`${indent}"${text}"`)
      }
      return
    }
    if (node.nodeType !== 1) {
      return
    }
    const element = node as HTMLElement
    const tag = element.tagName.toLowerCase()
    const attributes: string[] = []
    // The ids are numbered as they are met: by name, not in the order the attributes were written
    // (the server writes `aria-controls` in the markup, the client once the panel registered).
    // oxlint-disable-next-line unicorn/no-array-sort -- a local array (es2022 lib)
    const written = Array.from(element.attributes).sort((a, b) => (a.name < b.name ? -1 : 1))
    for (const { name, value } of written) {
      if (name === '_hk' || (tag === 'input' && (name === 'value' || name === 'checked'))) {
        continue
      }
      if (name === 'style') {
        const declarations: string[] = []
        for (let index = 0; index < element.style.length; index += 1) {
          const property = element.style[index]
          declarations.push(`${property}: ${element.style.getPropertyValue(property)}`)
        }
        if (declarations.length) {
          // oxlint-disable-next-line unicorn/no-array-sort -- a local array (es2022 lib)
          attributes.push(`style="${declarations.sort().join('; ')}"`)
        }
        continue
      }
      attributes.push(`${name}="${id(value)}"`)
    }
    if (tag === 'input') {
      const control = element as HTMLInputElement
      attributes.push(`.value="${control.value}"`, `.checked=${control.checked}`)
    }
    if (tag === 'textarea') attributes.push(`.value="${(element as HTMLTextAreaElement).value}"`)
    attributes.sort()
    lines.push(`${indent}<${[tag, ...attributes].join(' ')}>`)
    // Its text is the default the server writes, as an input's `value` attribute is.
    if (tag === 'textarea') return
    for (const child of Array.from(element.childNodes)) {
      describe(child, depth + 1)
    }
  }
  for (const child of Array.from(document.body.childNodes)) {
    describe(child, 0)
  }
  return lines
}

/**
 * What the hydration changed in the markup: nodes added or removed, text changed, and attributes
 * that hold another value than the server wrote (an attribute written again with its value, such
 * as the `value` a `defaultValue` reflects, leaves the markup as it was).
 */
function describeChanges(records: MutationRecord[]) {
  return records.flatMap((record) => {
    const target = record.target as Element
    if (record.type === 'attributes') {
      const now = target.getAttribute(record.attributeName!)
      return now === record.oldValue
        ? []
        : [`${target.tagName} ${record.attributeName}: ${record.oldValue} -> ${now}`]
    }
    if (record.type === 'childList') {
      return [
        `${record.target.nodeName} +${record.addedNodes.length} -${record.removedNodes.length}`,
      ]
    }
    return [`text ${record.oldValue} -> ${record.target.nodeValue}`]
  })
}

const cases = Object.keys(compositions).flatMap((name) => [
  { title: name, name, open: false },
  { title: `${name} (open)`, name, open: true },
])

afterEach(() => {
  document.body.innerHTML = ''
})

describe('server rendering and hydration', () => {
  it('covers every component', () => {
    const components = Object.keys(import.meta.glob('../../src/*/index.ts')).map(
      (file) => file.split('/')[3],
    )
    const covered = new Set(Object.values(compositions).flatMap(({ covers }) => covers))
    // Subpaths that render nothing: the styled Carousel's Embla plugin and TanStack Table's
    // table-core binding.
    const renderless = new Set(['unstable-carousel-controls', 'unstable-tanstack-table'])
    expect(
      components.filter((component) => !covered.has(component) && !renderless.has(component)),
    ).toEqual([])
  })

  it.each(cases)('$title', async ({ name, open }) => {
    const first = withoutBrowserGlobals(() => serverModule.renderOnServer(name, open))
    const second = withoutBrowserGlobals(() => serverModule.renderOnServer(name, open))
    expect(second.html).toBe(first.html)

    const container = document.createElement('div')
    container.innerHTML = first.html
    document.body.append(container)
    const serverNodes = Array.from(container.querySelectorAll('*'))
    installHydrationScript(first.script)

    const observer = new MutationObserver(() => {})
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      characterData: true,
      characterDataOldValue: true,
    })
    let changes: string[] | undefined
    let replaced: Element[] = []
    let dispose: (() => void) | undefined
    const warnings = await collectLogs(async () => {
      dispose = hydrate(
        () => (
          <CompositionRoot
            name={name}
            open={open}
            onHydrated={() => {
              changes = describeChanges(observer.takeRecords())
              replaced = serverNodes.filter((node) => !node.isConnected)
            }}
          />
        ),
        container,
      )
      await settle()
    })
    observer.disconnect()

    expect(warnings).toEqual([])
    expect(changes).toEqual([])
    expect(replaced).toEqual([])
    const hydratedPage = describePage()
    dispose!()
    document.body.innerHTML = ''

    const client = document.createElement('div')
    document.body.append(client)
    const disposeClient = render(() => <CompositionRoot name={name} open={open} />, client)
    await settle()
    const clientPage = describePage()
    disposeClient()

    expect(hydratedPage).toEqual(clientPage)
  })

  it.each(['DatePicker', 'Cascader', 'ColorPicker'])(
    'reads no document.body while the %s portal renders on the server',
    (name) => {
      const body = vi.spyOn(Document.prototype, 'body', 'get').mockImplementation(() => {
        throw new ReferenceError('document is not defined')
      })
      try {
        expect(() => serverModule.renderOnServer(name, false)).not.toThrow()
        expect(() => serverModule.renderOnServer(name, true)).not.toThrow()
      } finally {
        body.mockRestore()
      }
    },
  )

  it('announces the TransferList filter result after hydration', async () => {
    const { html, script } = withoutBrowserGlobals(() =>
      serverModule.renderOnServer('TransferList', false),
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    installHydrationScript(script)
    const dispose = hydrate(() => <CompositionRoot name="TransferList" open={false} />, container)
    await settle()

    const input = container.querySelector<HTMLInputElement>('input[type="search"]')!
    const status = container.querySelector('[role="group"]')!.lastElementChild!
    input.focus()
    input.value = 'roof'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    flush()
    expect(status.textContent).toBe('')

    await new Promise((resolve) => {
      setTimeout(resolve, 700)
    })
    expect(status.textContent?.replace(/⁠/g, '')).toBe('2 items shown')
    dispose()
  })

  it('masks typing into the MaskedInput after hydration', async () => {
    const { html, script } = withoutBrowserGlobals(() =>
      serverModule.renderOnServer('MaskedInput', false),
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    installHydrationScript(script)
    const dispose = hydrate(() => <CompositionRoot name="MaskedInput" open={false} />, container)
    await settle()

    const input = container.querySelector<HTMLInputElement>('input:not([aria-hidden])')!
    const hidden = container.querySelector<HTMLInputElement>('input[aria-hidden]')!
    const guide = container.querySelector('[data-remaining]')!
    expect(input.value).toBe('(555')
    input.focus()
    input.setSelectionRange(4, 4)
    const event = new InputEvent('beforeinput', {
      bubbles: true,
      cancelable: true,
      inputType: 'insertText',
      data: '1',
    })
    expect(input.dispatchEvent(event)).toBe(false)
    await settle()

    expect(input.value).toBe('(555) 1')
    expect([input.selectionStart, input.selectionEnd]).toEqual([7, 7])
    expect(hidden.value).toBe('5551')
    expect(guide.textContent).toBe('__-____')
    dispose()
  })

  it('formats typing into the CurrencyInput after hydration', async () => {
    const { html, script } = withoutBrowserGlobals(() =>
      serverModule.renderOnServer('CurrencyInput', false),
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    installHydrationScript(script)
    const dispose = hydrate(() => <CompositionRoot name="CurrencyInput" open={false} />, container)
    await settle()

    const input = container.querySelector<HTMLInputElement>('input:not([aria-hidden])')!
    const hidden = container.querySelector<HTMLInputElement>('input[aria-hidden]')!
    expect(input.value).toBe('$1,234.50')
    expect(hidden.value).toBe('1234.5')
    input.focus()
    input.setSelectionRange(6, 6)
    const event = new InputEvent('beforeinput', {
      bubbles: true,
      cancelable: true,
      inputType: 'insertText',
      data: '7',
    })
    expect(input.dispatchEvent(event)).toBe(false)
    await settle()

    expect(input.value).toBe('$12,347.50')
    expect([input.selectionStart, input.selectionEnd]).toEqual([7, 7])
    expect(hidden.value).toBe('12347.5')
    dispose()
  })

  it('keeps the TextareaAutosize text and rows through hydration and takes typing after it', async () => {
    const { html, script } = withoutBrowserGlobals(() =>
      serverModule.renderOnServer('TextareaAutosize', false),
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    installHydrationScript(script)
    const server = container.querySelector('textarea')!
    expect(server.value).toBe('one\ntwo\nthree')
    const dispose = hydrate(
      () => <CompositionRoot name="TextareaAutosize" open={false} />,
      container,
    )
    await settle()

    const textarea = container.querySelector('textarea')!
    expect(textarea).toBe(server)
    expect(textarea.value).toBe('one\ntwo\nthree')
    expect(textarea.getAttribute('rows')).toBe('3')
    expect(textarea.hasAttribute('data-dirty')).toBe(false)
    textarea.value = 'one'
    textarea.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await settle()

    expect(textarea.hasAttribute('data-dirty')).toBe(true)
    expect(textarea.getAttribute('rows')).toBe('3')
    dispose()
  })
})
