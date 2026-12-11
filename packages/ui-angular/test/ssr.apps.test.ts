import { Component, provideZonelessChangeDetection, APP_ID } from '@angular/core'
import type { Type } from '@angular/core'
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser'
import { describe, expect, it } from 'vitest'
import { Tabs } from '../src/tabs'
import { hydrate, serverRender } from './ssr/harness'

const TEMPLATE = `
  <div hamurTabsRoot defaultValue="a">
    <div hamurTabsList>
      <button hamurTabsTab value="a">A</button>
      <button hamurTabsTab value="b">B</button>
      <button hamurTabsTab value="c">C</button>
    </div>
    <div hamurTabsPanel value="a">Panel A</div>
    <div hamurTabsPanel value="b">Panel B</div>
    <div hamurTabsPanel value="c">Panel C</div>
  </div>
`

function app(selector: string): Type<unknown> {
  class Root {}
  Component({ selector, imports: [Tabs], template: TEMPLATE })(Root)
  return Root
}

describe('applications on one page', () => {
  it('hydrates the second application after the first one is stable', async () => {
    const first = app('first-app')
    const second = app('second-app')
    const firstServer = await serverRender(first, 'first', 'first-app')
    const secondServer = await serverRender(second, 'second', 'second-app')
    const body = (html: string) =>
      `<div>${new DOMParser().parseFromString(html, 'text/html').body.innerHTML.replace('<!--nghm-->', '')}</div>`
    document.body.innerHTML = '<!--nghm-->' + body(firstServer.html) + body(secondServer.html)

    const one = await hydrate(first, null, undefined, 'first')
    const messages: string[] = []
    const original = console.error
    console.error = (...args: unknown[]) => messages.push(args.map(String).join(' '))
    const two = await bootstrapApplication(second, {
      providers: [
        provideZonelessChangeDetection(),
        provideClientHydration(),
        { provide: APP_ID, useValue: 'second' },
      ],
    }).finally(() => {
      console.error = original
    })
    await two.whenStable()
    try {
      expect(one.messages).toEqual([])
      expect(messages).toEqual([])
      const tab = [...document.querySelectorAll('second-app [role=tab]')].find(
        (node) => node.textContent === 'B',
      ) as HTMLElement
      tab.click()
      await two.whenStable()
      expect(document.querySelector('second-app [role=tabpanel]')?.textContent).toBe('Panel B')
    } finally {
      two.destroy()
      one.destroy()
    }
  })
})
