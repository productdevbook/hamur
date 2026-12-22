import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInstance } from '@hamur/ui-core/primitive/index'
import { overflowListPrimitive } from '../src/overflow-list'
import { getSectionNavPrehydrationScript } from '../src/section-nav-prehydration'
import { createNavs, frame } from './primitive/section-nav-fixture'

const CSS = `
  body { margin: 0 }
  nav { margin-left: 300px; width: 200px }
  ul { display: flex; margin: 0; padding: 0; border: 3px solid; list-style: none; font: 16px/20px monospace }
  li { flex: none }
  a { display: block; padding: 0 10px }
  [aria-hidden] { position: absolute; height: 2px; bottom: 0; left: var(--active-link-left); width: var(--active-link-width) }
  .by-right { left: auto; right: var(--active-link-right) }
  [hidden] { display: none }
  .strip { overflow-x: auto }
  .placed { position: relative }
`

const sections = (active: number, count = 10) =>
  Array.from({ length: count }, (_, index) => ({
    text: `Section ${index}`,
    active: index === active,
  }))

describe.skipIf(typeof document === 'undefined')('SectionNav in a browser', () => {
  let navs: ReturnType<typeof createNavs>
  let style: HTMLStyleElement

  beforeEach(() => {
    navs = createNavs()
    style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
  })
  afterEach(() => {
    navs.unmountAll()
    style.remove()
    window.scrollTo(0, 0)
  })

  type Nav = ReturnType<typeof navs.nav>
  const strip = (
    active: number,
    { className = 'strip placed', options = {}, rtl = false, count = 10 } = {},
  ) => {
    const parent = document.createElement('div')
    if (rtl) parent.dir = 'rtl'
    document.body.append(parent)
    const nav = navs.nav(sections(active, count), { options, parent })
    nav.list.className = className
    return nav
  }

  const expectOver = ({ bar, links }: Nav, index: number) => {
    const own = bar.getBoundingClientRect()
    const link = links[index].anchor.getBoundingClientRect()
    expect(bar.hidden).toBe(false)
    expect(own.width).toBeCloseTo(link.width, 0)
    expect(own.left).toBeCloseTo(link.left, 0)
  }
  const expectInView = ({ list, links }: Nav, index: number) => {
    const outer = list.getBoundingClientRect()
    const inner = links[index].anchor.getBoundingClientRect()
    expect(inner.left).toBeGreaterThanOrEqual(outer.left - 1)
    expect(inner.right).toBeLessThanOrEqual(outer.right + 1)
  }
  const isOutOfView = ({ list, links }: Nav, index: number) => {
    const outer = list.getBoundingClientRect()
    const inner = links[index].anchor.getBoundingClientRect()
    return inner.right > outer.right + 1 || inner.left < outer.left - 1
  }
  const edges = ({ list }: Nav) => [
    list.hasAttribute('data-overflow-x-start'),
    list.hasAttribute('data-overflow-x-end'),
  ]

  describe('the Indicator', () => {
    it('is over the active Link before the first frame', async () => {
      const nav = strip(1, { count: 2 })
      await Promise.resolve()
      expectOver(nav, 1)
    })

    it('moves to another active Link in one step, with no resize mark', async () => {
      const nav = strip(0, { count: 2 })
      await frame()
      const seen = new Set<string>()
      new MutationObserver(() => {
        seen.add(`${nav.bar.hidden} ${nav.bar.hasAttribute('data-resizing')}`)
      }).observe(nav.bar, { attributes: true })
      nav.links[0].setActive(false)
      nav.links[1].setActive(true)
      await frame()
      expectOver(nav, 1)
      expect(Array.from(seen)).toEqual(['false false'])
    })

    it('follows a counter that grows before it, marked as a resize for one frame', async () => {
      const nav = strip(1, { count: 2 })
      await frame()
      const seen: boolean[] = []
      new MutationObserver(() => seen.push(nav.bar.hasAttribute('data-resizing'))).observe(
        nav.bar,
        {
          attributes: true,
          attributeFilter: ['data-resizing'],
        },
      )
      nav.links[0].anchor.append(' 1,204')
      await frame()
      await frame()
      expectOver(nav, 1)
      expect(seen).toEqual([true, false])
    })

    it('follows a Link inserted before it', async () => {
      const nav = strip(0, { count: 1 })
      await frame()
      nav.add({ text: 'First' }, nav.links[0].item)
      await frame()
      expectOver(nav, 0)
      expect(nav.links[0].item.offsetLeft).toBeGreaterThan(0)
    })

    it.each([{ rtl: false }, { rtl: true }])(
      'is right in a scrolled strip, rtl $rtl',
      async ({ rtl }) => {
        const nav = strip(6, { rtl })
        await frame()
        expect(Math.abs(nav.list.scrollLeft)).toBeGreaterThan(100)
        expectOver(nav, 6)
      },
    )

    it.each([
      { rtl: false, active: 0 },
      { rtl: false, active: 6 },
      { rtl: true, active: 0 },
      { rtl: true, active: 6 },
    ])('is right when it is placed by its right side, rtl $rtl, Link $active', async (row) => {
      const nav = strip(row.active, { rtl: row.rtl })
      nav.bar.className = 'by-right'
      await frame()
      expect(nav.list.scrollWidth).toBeGreaterThan(nav.list.clientWidth)
      expectOver(nav, row.active)
    })

    it('follows an entry that is not an Item put before it', async () => {
      const nav = strip(1, { count: 2 })
      await frame()
      const { left } = nav.links[1].anchor.getBoundingClientRect()
      const entry = document.createElement('li')
      entry.append('Label')
      nav.list.insertBefore(entry, nav.links[1].item)
      await frame()
      expect(nav.links[1].anchor.getBoundingClientRect().left).toBeGreaterThan(left)
      expectOver(nav, 1)
    })

    it('is hidden with no active Link and with one that is hidden', async () => {
      const nav = strip(0, { count: 2 })
      await frame()
      expect(nav.bar.hidden).toBe(false)
      nav.links[0].item.hidden = true
      await frame()
      expect(nav.bar.hidden).toBe(true)
      nav.links[0].item.hidden = false
      await frame()
      expect(nav.bar.hidden).toBe(false)
      nav.links[0].setActive(false)
      await frame()
      expect(nav.bar.hidden).toBe(true)
    })

    it('is placed once a nav mounted outside the document is put in it', async () => {
      const parent = document.createElement('div')
      const nav = navs.nav(sections(1, 2), { parent })
      nav.list.className = 'placed'
      await frame()
      expect(nav.bar.hidden).toBe(true)
      document.body.append(parent)
      await frame()
      await frame()
      expectOver(nav, 1)
    })
  })

  describe('the strip', () => {
    it.each([
      { name: 'a positioned List', className: 'strip placed', rtl: false },
      { name: 'a List with no position', className: 'strip', rtl: false },
      { name: 'a List with no position, right to left', className: 'strip', rtl: true },
    ])('starts at the active Link in $name, with the page still', async ({ className, rtl }) => {
      const above = document.createElement('div')
      above.style.height = '3000px'
      document.body.append(above)
      const nav = strip(5, { className, rtl })
      await frame()
      expectInView(nav, 5)
      expect(isOutOfView(nav, 0)).toBe(true)
      expect(window.scrollY).toBe(0)
    })

    it('scrolls no further than the Link needs in a List with no position', async () => {
      const nav = strip(5, { className: 'strip' })
      await frame()
      const { right } = nav.list.getBoundingClientRect()
      expect(nav.links[5].anchor.getBoundingClientRect().right).toBeCloseTo(right - 3, 0)
    })

    it('scrolls to another active Link', async () => {
      const nav = strip(0)
      await frame()
      expect(isOutOfView(nav, 8)).toBe(true)
      nav.links[0].setActive(false)
      nav.links[8].setActive(true)
      await frame()
      expectInView(nav, 8)
    })

    it('scrolls to the active Link again when the row is resized', async () => {
      const nav = strip(5)
      await frame()
      nav.list.scrollLeft = 0
      await frame()
      expect(isOutOfView(nav, 5)).toBe(true)
      nav.root.style.width = '180px'
      await frame()
      expectInView(nav, 5)
    })

    it('keeps a focused Link in view when the row is resized, until focus leaves it', async () => {
      const nav = strip(6)
      await frame()
      nav.links[6].anchor.focus()
      const home = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
      nav.links[6].anchor.dispatchEvent(home)
      await frame()
      expect(document.activeElement).toBe(nav.links[0].anchor)
      expectInView(nav, 0)
      nav.root.style.width = '180px'
      await frame()
      expectInView(nav, 0)
      expect(isOutOfView(nav, 6)).toBe(true)
      nav.links[0].anchor.blur()
      nav.root.style.width = '190px'
      await frame()
      expectInView(nav, 6)
    })

    it('scrolls to a focused Link that a narrower row would cut off', async () => {
      const nav = strip(6)
      await frame()
      nav.list.scrollLeft = 0
      nav.links[1].anchor.focus()
      await frame()
      expectInView(nav, 1)
      const { scrollLeft } = nav.list
      nav.root.style.width = '130px'
      await frame()
      expect(nav.list.scrollLeft).toBeGreaterThan(scrollLeft)
      expectInView(nav, 1)
      expect(isOutOfView(nav, 6)).toBe(true)
    })

    it.each([
      { name: 'active Link', of: (nav: Nav) => nav.links[6].anchor },
      { name: 'List', of: (nav: Nav) => nav.list },
    ])('scrolls back to the active Link when focus is on the $name', async ({ of }) => {
      const nav = strip(6)
      nav.list.tabIndex = -1
      await frame()
      of(nav).focus({ preventScroll: true })
      expect(document.activeElement).toBe(of(nav))
      nav.list.scrollLeft = 0
      await frame()
      expect(isOutOfView(nav, 6)).toBe(true)
      nav.root.style.width = '180px'
      await frame()
      expectInView(nav, 6)
    })

    it('leaves a Link the reader put inside the scroll padding when a counter grows', async () => {
      const nav = strip(5)
      nav.list.style.scrollPaddingInline = '32px'
      await frame()
      const { offsetLeft } = nav.links[5].item
      nav.list.scrollLeft = offsetLeft - 10
      await frame()
      expect(nav.list.scrollLeft).toBe(offsetLeft - 10)
      nav.links[8].anchor.append(' 12')
      await frame()
      expect(nav.list.scrollLeft).toBe(offsetLeft - 10)
    })

    it('keeps the Link in view through a label that grows, unless it was scrolled away', async () => {
      const nav = strip(5)
      await frame()
      nav.links[0].anchor.append(' with a longer label')
      await frame()
      expectInView(nav, 5)
      nav.list.scrollLeft = 0
      await frame()
      nav.links[1].anchor.append(' with a longer label')
      await frame()
      expect(nav.list.scrollLeft).toBe(0)
    })

    it('stays with scrollActiveIntoView off, until it is turned on', async () => {
      const nav = strip(5, { options: { scrollActiveIntoView: false } })
      await frame()
      expect(nav.list.scrollLeft).toBe(0)
      nav.instance.update({ scrollActiveIntoView: true })
      await frame()
      expectInView(nav, 5)
    })

    it.each([{ rtl: false }, { rtl: true }])(
      'tells the sides it overflows, rtl $rtl',
      async ({ rtl }) => {
        const nav = strip(0, { rtl })
        const max = nav.list.scrollWidth - nav.list.clientWidth
        const to = async (offset: number) => {
          nav.list.scrollLeft = rtl ? -offset : offset
          await frame()
          await frame()
        }
        await frame()
        expect(edges(nav)).toEqual([false, true])
        await to(100)
        expect(edges(nav)).toEqual([true, true])
        await to(max)
        expect(edges(nav)).toEqual([true, false])
      },
    )

    it('has no edges when the List does not scroll', async () => {
      const nav = strip(0, { className: 'placed' })
      await frame()
      expect(nav.list.scrollWidth).toBeGreaterThan(nav.list.clientWidth)
      expect(edges(nav)).toEqual([false, false])
    })
  })

  it('shares its elements with an Overflow List that keeps the active Link', async () => {
    const parent = document.createElement('div')
    document.body.append(parent)
    const nav = navs.nav(sections(6), { parent })
    nav.list.className = 'placed'
    const more = document.createElement('li')
    more.innerHTML = '<button type="button">More</button>'
    nav.list.insertBefore(more, nav.bar)
    const host = { env: 'browser' as const, document }
    const overflow = createInstance(overflowListPrimitive, { host, options: {} })
    nav.links.forEach(({ item }, index) =>
      navs.bind(overflow, 'item', item, { key: item, value: String(index), pinned: index === 6 }),
    )
    navs.bind(overflow, 'indicator', more)
    navs.bind(overflow, 'root', nav.list)
    await frame()
    await frame()
    expect(nav.links[6].item.hidden).toBe(false)
    expect(nav.links[5].item.hidden).toBe(true)
    expect(more.hidden).toBe(false)
    expectOver(nav, 6)
    expect(Array.from(nav.list.children).every(({ localName }) => localName === 'li')).toBe(true)
  })

  describe('before hydration', () => {
    async function load({ options = {}, rtl = false, after = '', bar: placed = '' } = {}) {
      const page = document.createElement('iframe')
      page.width = '600'
      document.body.append(page)
      const doc = page.contentDocument!
      const rows = sections(6)
        .map(
          ({ text, active }) =>
            `<li><a href="#"${active ? ' aria-current="page" data-active' : ''}>${text}</a></li>`,
        )
        .join('')
      doc.open()
      doc.write(
        `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><style>${CSS}</style><nav><ul class="strip placed">${rows}` +
          `<li id="bar" class="${placed}" role="presentation" aria-hidden="true" hidden></li>` +
          `<script>${getSectionNavPrehydrationScript(options)}</script>${after}</ul></nav></html>`,
      )
      doc.close()
      await new Promise<void>((resolve) => {
        page.contentWindow!.requestAnimationFrame(() => setTimeout(resolve, 0))
      })
      const list = doc.querySelector('ul')!
      const bar = doc.getElementById('bar')!
      const link = doc.querySelector('[data-active]')!
      return {
        list,
        bar,
        rects: [bar, link, list].map((each) => each.getBoundingClientRect()),
      }
    }

    it.each([
      { rtl: false, side: 'left' },
      { rtl: true, side: 'left' },
      { rtl: false, side: 'right' },
      { rtl: true, side: 'right' },
    ])(
      'places the Indicator by its $side side and starts at the Link, rtl $rtl',
      async ({ rtl, side }) => {
        const { bar, rects } = await load({ rtl, bar: side === 'right' ? 'by-right' : '' })
        const [own, link, list] = rects
        expect(bar.hidden).toBe(false)
        expect(own.left).toBeCloseTo(link.left, 0)
        expect(own.width).toBeCloseTo(link.width, 0)
        expect(link.left).toBeGreaterThanOrEqual(list.left - 1)
        expect(link.right).toBeLessThanOrEqual(list.right + 1)
      },
    )

    it('leaves the row at its start with scrollActiveIntoView off', async () => {
      const { list, bar } = await load({ options: { scrollActiveIntoView: false } })
      expect(bar.hidden).toBe(false)
      expect(list.scrollLeft).toBe(0)
    })

    it('leaves the Indicator to the part that binds before the first frame', async () => {
      const nav = navs.nav(sections(3, 4), { indicator: false })
      nav.list.className = 'placed'
      for (const { item } of nav.links) item.style.width = '70.4px'
      nav.bar.hidden = true
      const script = document.createElement('script')
      script.textContent = getSectionNavPrehydrationScript()
      nav.list.append(nav.bar, script)
      const left = () => Number.parseFloat(nav.bar.style.getPropertyValue('--active-link-left'))
      expect(left()).toBe(211)
      navs.bind(nav.instance, 'indicator', nav.bar)
      await frame()
      await frame()
      expect(left()).toBeCloseTo(211.2, 1)
    })

    it('follows what a later script hides', async () => {
      const after =
        '<script>for (const each of Array.from(document.querySelectorAll("li")).slice(1, 6)) each.hidden = true</script>'
      const { bar, rects } = await load({ after })
      const [own, link] = rects
      await vi.waitFor(() => expect(bar.hidden).toBe(false))
      expect(own.left).toBeCloseTo(link.left, 0)
    })
  })
})
