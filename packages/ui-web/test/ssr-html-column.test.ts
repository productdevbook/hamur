import { describe, expect, it } from 'vitest'
import { builders } from './ssr-html/builders'
import { fiveMarkup } from './ssr-html/five'
import { upgradeLogs } from './ssr-html/upgrade'

describe('the web column of the server HTML parity', () => {
  const build = builders.conformance

  it('writes a template as the five write the part: the slot tag, a native control unwrapped', () => {
    const markup = build.markup({ defaultChecked: true })
    expect(markup).toContain('<ssr-conformance-trigger><button')
    const five = fiveMarkup(markup, build.tags, build.nameOf, build.authored)
    expect(five).not.toMatch(/ssr-conformance/)
    const host = document.createElement('div')
    host.innerHTML = five
    const root = host.firstElementChild!
    expect(root.localName).toBe('span')
    expect(root.getAttribute('role')).toBe('switch')
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(root.hasAttribute('checked')).toBe(false)
    expect(root.children[0].localName).toBe('span')
    expect(root.children[1].localName).toBe('button')
    expect(root.children[1].getAttribute('data-slot')).toBe('conformance-trigger')
  })

  it('keeps the attributes the slot writes for each state', () => {
    const on = fiveMarkup(
      build.markup({ defaultChecked: true }),
      build.tags,
      build.nameOf,
      build.authored,
    )
    const off = fiveMarkup(
      build.markup({ defaultChecked: false }),
      build.tags,
      build.nameOf,
      build.authored,
    )
    expect(on).toContain('aria-checked="true"')
    expect(off).toContain('aria-checked="false"')
  })
})

describe('upgrade mutations', () => {
  it.each([{ checked: true }, { checked: false }])(
    'reports a redundant write before an indicator becomes visible, checked=$checked',
    ({ checked }) => {
      const tag = 'hamur-menu-checkbox-item-indicator'
      const indicator = document.createElement(tag)
      indicator.toggleAttribute('data-checked', checked)
      indicator.hidden = true
      const observer = new MutationObserver(() => {})
      observer.observe(indicator, { attributes: true, attributeOldValue: true })
      indicator.setAttribute('hidden', '')
      indicator.removeAttribute('hidden')
      const logs = upgradeLogs(observer.takeRecords())
      observer.disconnect()
      expect(logs).toEqual([
        `${tag}: the upgrade wrote hidden again`,
        `${tag}: the upgrade ${checked ? 'showed the checked indicator' : 'wrote hidden again'}`,
      ])
    },
  )
})
