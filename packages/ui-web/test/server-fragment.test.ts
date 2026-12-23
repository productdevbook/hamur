import { afterEach, describe, expect, it } from 'vitest'
import { commands } from 'vitest/browser'
import '../src/switch/index'
import '../src/checkbox/index'
import '../src/checkbox-group/index'
import '../src/slider/index'
import '../src/listbox/index'
import '../src/splitter/index'
import '../src/camera-capture/index'

const server = commands as unknown as {
  renderFragment(html: string, entries: string[]): Promise<string>
}

/** Attributes that hold a generated id, which the browser counts again: not compared. */
// What the server leaves to the browser: the ids it generates, the attributes that name one, and
// the labels a part reads as its author's.
const GENERATED =
  /^(?:id|for|data-id|aria-(?:label|labelledby|describedby|controls|activedescendant))$/

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

/** A style as the browser writes it, so `border: 0` and `border: 0px` read the same. */
function normalStyle(text: string) {
  const probe = document.createElement('div')
  probe.setAttribute('style', text)
  return probe.style.cssText
}

/** Each element's attributes, in document order, but the generated ids. */
const attributesOf = (root: ParentNode, later?: RegExp) =>
  [...root.querySelectorAll('*')].map((element) => ({
    element: element.localName,
    attributes: Object.fromEntries(
      [...element.attributes]
        .filter((attribute) => !GENERATED.test(attribute.name) && !later?.test(attribute.name))
        .map((attribute) => [
          attribute.name,
          attribute.name === 'style' ? normalStyle(attribute.value) : attribute.value,
        ])
        .sort(([a], [b]) => (a! < b! ? -1 : 1)),
    ),
  }))

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host
}

afterEach(() => {
  document.body.innerHTML = ''
})

/**
 * Each family's markup. `later` names what the browser writes when the parts register with their
 * root as they bind (a composite's tab stop, a list's emptiness), as the five write it in their
 * effects after hydrating: the server writes what the five's server render does.
 */
const families: { name: string; entries: string[]; html: string; later?: RegExp }[] = [
  {
    name: 'switch',
    entries: ['switch'],
    html: '<label><hamur-switch checked><hamur-switch-thumb></hamur-switch-thumb></hamur-switch> Wi-Fi</label>',
  },
  {
    name: 'checkbox',
    entries: ['checkbox'],
    html:
      '<label><hamur-checkbox><hamur-checkbox-indicator>✓</hamur-checkbox-indicator></hamur-checkbox> Terms</label>' +
      '<label><hamur-checkbox checked disabled><hamur-checkbox-indicator>✓</hamur-checkbox-indicator></hamur-checkbox> News</label>',
  },
  {
    name: 'checkbox group',
    entries: ['checkbox', 'checkbox-group'],
    html:
      '<hamur-checkbox-group aria-label="Fruit">' +
      '<label><hamur-checkbox value="apple"></hamur-checkbox> Apple</label>' +
      '<label><hamur-checkbox value="pear"></hamur-checkbox> Pear</label>' +
      '</hamur-checkbox-group>',
  },
  {
    name: 'slider',
    entries: ['slider'],
    html:
      '<hamur-slider min="10" max="90"><hamur-slider-label>Volume</hamur-slider-label>' +
      '<hamur-slider-control><hamur-slider-track><hamur-slider-indicator></hamur-slider-indicator>' +
      '<hamur-slider-thumb aria-label="Volume"></hamur-slider-thumb></hamur-slider-track></hamur-slider-control></hamur-slider>',
  },
  {
    name: 'listbox',
    entries: ['listbox'],
    html:
      '<hamur-listbox aria-label="Fruit">' +
      '<hamur-listbox-item value="apple"><hamur-listbox-item-text>Apple</hamur-listbox-item-text></hamur-listbox-item>' +
      '<hamur-listbox-item value="pear" disabled><hamur-listbox-item-text>Pear</hamur-listbox-item-text></hamur-listbox-item>' +
      '</hamur-listbox>',
    later: /^(?:tabindex|data-empty)$/,
  },
  {
    name: 'camera capture',
    entries: ['camera-capture'],
    html:
      '<hamur-camera-capture>' +
      '<hamur-camera-capture-video><video></video></hamur-camera-capture-video>' +
      '<hamur-camera-capture-start-trigger><button>Start camera</button></hamur-camera-capture-start-trigger>' +
      '<hamur-camera-capture-device-select><select></select></hamur-camera-capture-device-select>' +
      '<hamur-camera-capture-status></hamur-camera-capture-status>' +
      '</hamur-camera-capture>',
  },
]

describe('renderFragment', () => {
  it.each(families)(
    'writes the attributes the $name elements have once upgraded',
    async ({ html, entries, later }) => {
      const rendered = await server.renderFragment(html, entries)
      const template = document.createElement('template')
      template.innerHTML = rendered
      const upgraded = mount(html)
      await settle()
      expect(attributesOf(template.content, later)).toEqual(attributesOf(upgraded, later))
    },
  )

  it.each(families)(
    'leaves the $name elements that upgrade over it nothing to write',
    async ({ html, entries, later }) => {
      const rendered = await server.renderFragment(html, entries)
      const host = document.createElement('div')
      const writes: string[] = []
      const observer = new MutationObserver((records) => {
        for (const record of records)
          if (
            record.attributeName &&
            !GENERATED.test(record.attributeName) &&
            !later?.test(record.attributeName)
          )
            writes.push(`${(record.target as Element).localName} ${record.attributeName}`)
      })
      observer.observe(host, { attributes: true, subtree: true })
      host.innerHTML = rendered
      document.body.append(host)
      await settle()
      observer.disconnect()
      expect(writes).toEqual([])
    },
  )

  it('keeps the markup that is not a part as written', async () => {
    const html =
      '<p class="a" data-x=\'1\'>Text &amp; more<br>\n<!-- note --></p><svg><path d="M0 0" /></svg>'
    expect(await server.renderFragment(html, [])).toBe(html)
  })

  it('keeps a template beside another, and what comes after them', async () => {
    const html =
      '<ul><template data-a><li>A<template><b></b></template></li></template><template><li>B</li></template><li>C</li></ul>'
    expect(await server.renderFragment(html, [])).toBe(html)
  })

  it.each([
    { name: 'a data URL', value: 'url(data:image/gif;base64,R0lGODlhAQABAAAAACw=)' },
    {
      name: 'a quoted data URL with parentheses',
      value: `url("data:image/svg+xml;utf8,<svg style='fill:red;stroke:rgb(0 0 0)'/>")`,
    },
  ])("keeps $name in the author's style of a part that writes one", async ({ value }) => {
    const host = document.createElement('div')
    const authored = document.createElement('hamur-slider')
    authored.style.backgroundImage = value
    const background = authored.style.backgroundImage
    expect(background).not.toBe('')
    host.innerHTML = await server.renderFragment(authored.outerHTML, ['slider'])
    const { style } = host.querySelector<HTMLElement>('hamur-slider')!
    expect(style.backgroundImage).toBe(background)
    expect(style.getPropertyValue('--slider-range-end')).toBe('0%')
  })

  it('renders a splitter separator focusable, with the size of the panel before it and no label of its own', async () => {
    const rendered = await server.renderFragment(
      '<hamur-splitter><hamur-splitter-panel value="a" aria-label="Files"></hamur-splitter-panel>' +
        '<hamur-splitter-separator></hamur-splitter-separator>' +
        '<hamur-splitter-panel value="b"></hamur-splitter-panel></hamur-splitter>',
      ['splitter'],
    )
    const template = document.createElement('template')
    template.innerHTML = rendered
    const separator = template.content.querySelector('hamur-splitter-separator')!
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('tabindex')).toBe('0')
    expect(separator.getAttribute('aria-valuenow')).toBe('50')
    // The label it takes from the panel is an option it reads: written by the server, it would read as the author's.
    expect(separator.hasAttribute('aria-label')).toBe(false)
  })

  it('keeps what follows a template outside it', async () => {
    const html =
      '<template id="one"><p>One</p></template><template id="two"><p>Two</p></template><p>After</p>'
    expect(await server.renderFragment(html, ['switch'])).toBe(html)
  })
})
