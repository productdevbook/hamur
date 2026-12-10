import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { Separator } from '../src/separator'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(Separator, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return container.firstElementChild as HTMLElement
}

// The `style` attribute React leaves: react-dom writes each key to the element's `style` property,
// a number other than 0 with `px` (`setValueForStyles`), so the browser serializes the attribute.
function reactStyle(style: Record<string, string | number>) {
  const element = document.createElement('div')
  for (const [key, value] of Object.entries(style)) {
    ;(element.style as unknown as Record<string, string>)[key] =
      typeof value === 'number' && value !== 0 ? `${value}px` : String(value)
  }
  return declarations(element)
}

// The declarations as a set: jsdom puts a shorthand written through `cssText` last, and the
// parity run compares the declarations as a set too.
function declarations(element: HTMLElement) {
  return new Set(
    (element.getAttribute('style') ?? '')
      .split(';')
      .map((declaration) => declaration.trim())
      .filter(Boolean),
  )
}

describe('Svelte inline style', () => {
  it('serializes a style object as React writes it', async () => {
    const style = { border: 0, padding: 0, width: 1, WebkitUserSelect: 'none', userSelect: 'none' }
    const element = await render({ style })
    // The browser's serialization, not the text the style object turns into.
    expect(element.getAttribute('style')).toContain('border: 0px')
    expect(declarations(element)).toEqual(reactStyle(style))
  })
})
