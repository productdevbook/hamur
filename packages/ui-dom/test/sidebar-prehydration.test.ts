// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { getSidebarPrehydrationScript } from '../src/sidebar-prehydration'

/** The server HTML of an expanded sidebar: with `data-slot`, or a web page's elements. */
const FRAMEWORK = `<div data-slot="sidebar" data-open style="--sidebar-width: 256px;">
  <button data-slot="sidebar-trigger" aria-expanded="true" data-panel-open></button>
  <div data-slot="sidebar-panel" data-open></div>
  <div data-slot="sidebar-resize-handle" data-open tabindex="0"></div>
</div>`
const WEB = `<hamur-sidebar data-open style="--sidebar-width: 256px;">
  <hamur-sidebar-trigger><button aria-expanded="true" data-panel-open></button></hamur-sidebar-trigger>
  <hamur-sidebar-panel data-open></hamur-sidebar-panel>
  <hamur-sidebar-resize-handle data-open tabindex="0"></hamur-sidebar-resize-handle>
</hamur-sidebar>`

function run(html: string, script: string | null) {
  document.body.innerHTML = html
  const root = document.body.firstElementChild as HTMLElement
  const element = document.createElement('script')
  root.append(element)
  Object.defineProperty(document, 'currentScript', { value: element, configurable: true })
  try {
    // eslint-disable-next-line no-new-func
    new Function(script!)()
  } finally {
    delete (document as any).currentScript
  }
  const [trigger, panel, handle] = Array.from(root.children) as HTMLElement[]
  return {
    root,
    trigger: (trigger.localName === 'button' ? trigger : trigger.firstElementChild) as HTMLElement,
    panel,
    handle,
  }
}

const local = { storageKey: 'sb', storage: 'local' as const }

describe('getSidebarPrehydrationScript', () => {
  afterEach(() => {
    window.localStorage.removeItem('sb')
    document.body.innerHTML = ''
  })

  it.each([
    { name: 'data-slot', html: FRAMEWORK },
    { name: 'web elements', html: WEB },
  ])('writes the stored state on the parts found by $name', ({ html }) => {
    window.localStorage.setItem('sb', '{"open":false,"collapsedTo":"hidden","width":320}')
    const { root, trigger, panel, handle } = run(html, getSidebarPrehydrationScript(local))
    expect(root.style.getPropertyValue('--sidebar-width')).toBe('320px')
    for (const part of [root, panel, handle]) {
      expect(part.hasAttribute('data-open')).toBe(false)
      expect(part.hasAttribute('data-closed')).toBe(true)
      expect(part.getAttribute('data-collapsed')).toBe('hidden')
    }
    expect(panel.hasAttribute('inert')).toBe(true)
    expect(handle.hasAttribute('hidden')).toBe(true)
    expect(handle.hasAttribute('tabindex')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-panel-open')).toBe(false)
  })

  it('keeps the stored width within pixel bounds written as strings', () => {
    window.localStorage.setItem('sb', '{"open":true,"width":200}')
    const script = getSidebarPrehydrationScript({ ...local, minWidth: '320px' })
    expect(run(FRAMEWORK, script).root.style.getPropertyValue('--sidebar-width')).toBe('320px')
  })

  it('ignores a malformed stored `collapsedTo` and shows the prop`s', () => {
    window.localStorage.setItem('sb', '{"open":false,"collapsedTo":"none"}')
    const { root, panel } = run(
      FRAMEWORK,
      getSidebarPrehydrationScript({ ...local, collapsedTo: 'rail' }),
    )
    expect(root.getAttribute('data-collapsed')).toBe('rail')
    expect(panel.hasAttribute('inert')).toBe(false)
  })

  it('applies a stored `collapsedTo` alone to a sidebar the server rendered closed', () => {
    window.localStorage.setItem('sb', '{"collapsedTo":"hidden"}')
    const closed = FRAMEWORK.replace(/data-open/g, 'data-closed data-collapsed="rail"')
    const { root, panel } = run(closed, getSidebarPrehydrationScript(local))
    expect(root.getAttribute('data-collapsed')).toBe('hidden')
    expect(panel.hasAttribute('inert')).toBe(true)
  })

  it.each([
    { name: 'a cookie', options: { storageKey: 'sb' } },
    { name: 'no key', options: { storage: 'local' as const } },
    { name: 'a controlled open', options: { ...local, open: true } },
    { name: 'a controlled width', options: { ...local, width: 300 } },
  ])('renders no script with $name', ({ options }) => {
    expect(getSidebarPrehydrationScript(options)).toBe(null)
  })
})
