import { describe, expect, it } from 'vitest'
import { builders, webTemplate } from './ssr-html/builders'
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

function templateOf(component: string, props: Record<string, unknown>) {
  const builder = builders[component]
  return webTemplate(builder, builder.markup(props), props).content
}

async function upgrade(content: DocumentFragment) {
  const host = document.createElement('div')
  document.body.append(host)
  host.append(content)
  await new Promise((resolve) => setTimeout(resolve, 0))
  return host
}

describe('upgraded server templates', () => {
  it('keeps the authored Menubar orientation and opens only the first menu', async () => {
    const content = templateOf('menubar', {
      orientation: 'vertical',
      defaultOpen: true,
      modal: false,
      loopFocus: false,
    })
    const host = await upgrade(content)
    try {
      const bar = host.querySelector('hamur-menubar')!
      expect(bar.getAttribute('aria-orientation')).toBe('vertical')
      expect(bar.getAttribute('data-orientation')).toBe('vertical')
      const triggers = bar.querySelectorAll('hamur-menu-trigger > button')
      expect([...triggers].map((trigger) => trigger.getAttribute('aria-expanded'))).toEqual([
        'true',
        'false',
      ])
    } finally {
      host.remove()
    }
  })

  it('renders the JSON rows exactly once in the upgraded Virtualizer', async () => {
    const content = templateOf('json-tree-view', { virtualized: true, keyed: true })
    const virtualizer = content.querySelector('hamur-virtualizer')!
    const changes: MutationRecord[] = []
    const observer = new MutationObserver((records) => changes.push(...records))
    observer.observe(virtualizer, { attributeFilter: ['data-empty'] })
    const host = await upgrade(content)
    observer.disconnect()
    try {
      const tree = host.querySelector('hamur-json-tree-view')!
      expect(tree).toHaveProperty('virtualized', true)
      expect(tree.querySelectorAll('hamur-virtualizer')).toHaveLength(1)
      expect(tree.querySelector('hamur-virtualizer')).toBe(virtualizer)
      expect(changes).toHaveLength(0)
      const items = tree.querySelectorAll('hamur-json-tree-view-item')
      const keys = [...items].map(
        (item) => item.querySelector('hamur-json-tree-view-key')?.textContent,
      )
      expect(keys).toEqual(['name', 'tags', '0', '1', 'born', 'alive'])
      for (const item of items) expect(item.closest('hamur-virtualizer-row')).not.toBeNull()
    } finally {
      host.remove()
    }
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
