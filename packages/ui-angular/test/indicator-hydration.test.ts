/**
 * A server-rendered Indicator that its script placed on widths a late font or stylesheet then changed:
 * once Angular hydrates its element, it follows the active part again.
 */
import { Component, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { SectionNav } from '../src/section-nav'
import { SegmentGroup } from '../src/segment-group'
import { Tabs } from '../src/tabs'
import { hydrate, putServerHtml, serverRender } from './ssr/harness'

const CASES = [
  {
    name: 'Tabs',
    imports: [Tabs],
    prefix: '--active-tab-',
    template: `
      <div hamurTabsRoot [value]="value()">
        <div hamurTabsList class="row">
          <button hamurTabsTab class="entry" data-entry="a" value="a">A</button>
          <button hamurTabsTab class="entry" data-entry="b" value="b">B</button>
          <span hamurTabsIndicator class="bar" [renderBeforeHydration]="true"></span>
        </div>
      </div>`,
  },
  {
    name: 'Segment Group',
    imports: [SegmentGroup],
    prefix: '--active-segment-',
    template: `
      <div hamurSegmentGroupRoot class="row" aria-label="View" [value]="value()" (valueChange)="ignore()">
        <span hamurSegmentGroupIndicator class="bar" [renderBeforeHydration]="true"></span>
        <span hamurSegmentGroupItem class="entry" data-entry="a" value="a">A</span>
        <span hamurSegmentGroupItem class="entry" data-entry="b" value="b">B</span>
      </div>`,
  },
  {
    name: 'Section Nav',
    imports: [SectionNav],
    prefix: '--active-link-',
    template: `
      <nav hamurSectionNavRoot aria-label="Repository">
        <ul hamurSectionNavList class="row">
          <li hamurSectionNavItem class="entry" data-entry="a"><a hamurSectionNavLink class="fill" href="#a" [active]="value() === 'a'">A</a></li>
          <li hamurSectionNavItem class="entry" data-entry="b"><a hamurSectionNavLink class="fill" href="#b" [active]="value() === 'b'">B</a></li>
          <li hamurSectionNavIndicator class="bar" [renderBeforeHydration]="true"></li>
        </ul>
      </nav>`,
  },
]

const css = (prefix: string, width: number) => `
  .row { position: relative; display: flex; margin: 0; padding: 0; list-style: none }
  .entry { flex: none; box-sizing: border-box; width: ${width}px; height: 30px; padding: 0; border: 0 }
  .fill { display: block; height: 100% }
  .bar { position: absolute; height: 2px; left: var(${prefix}left); width: var(${prefix}width) }
`

function runScripts(scope: ParentNode) {
  for (const script of Array.from(scope.querySelectorAll('.bar + script'))) {
    const executed = document.createElement('script')
    executed.textContent = script.textContent
    script.replaceWith(executed)
  }
}

describe.skipIf(navigator.userAgent.includes('jsdom'))('an Indicator its script placed', () => {
  it.each(CASES)('follows the active part of $name once hydrated', async (row) => {
    class Root {
      value = signal('b')
      ignore() {}
    }
    Component({ selector: 'app-root', imports: row.imports, template: row.template })(Root)
    const root: Type<unknown> = Root
    const { html } = await serverRender(root)
    putServerHtml(html)
    const style = document.createElement('style')
    style.textContent = css(row.prefix, 60)
    document.head.append(style)
    const bar = document.querySelector<HTMLElement>('.bar')!
    const rect = (element: Element) => {
      const { left, width } = element.getBoundingClientRect()
      return { left, width }
    }
    const over = (id: string) => rect(document.querySelector(`[data-entry="${id}"]`)!)
    runScripts(document)
    expect(rect(bar)).toEqual(over('b'))
    expect(over('b')).toMatchObject({ width: 60 })

    style.textContent = css(row.prefix, 90.5)
    const hydrated = await hydrate(root, null)
    try {
      expect(document.querySelector('.bar')).toBe(bar)
      expect(over('b')).toMatchObject({ width: 90.5 })
      await vi.waitFor(() => expect(rect(bar)).toEqual(over('b')))

      ;(hydrated.app.components[0].instance as Root).value.set('a')
      await hydrated.app.whenStable()

      await vi.waitFor(() => expect(rect(bar)).toEqual(over('a')))
    } finally {
      hydrated.destroy()
    }
  })
})
