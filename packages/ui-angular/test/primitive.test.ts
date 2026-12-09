/**
 * The Angular renderer's own behavior (BN-438), on the generated parts of the conformance
 * primitive: what is Angular's about it (host bindings, the consumer's own attributes, zoneless
 * change detection, outputs, DI, hydration). The conformance suite runs in `primitive-conformance`.
 */
import { Component, Directive, computed, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { defineConformancePrimitive } from '../../../tests/ui/src/primitive/fixture'
import { flush, render } from './helpers'
import { hydrate, serverRender } from './ssr/harness'
import { loadAngular } from './primitive/harness'

let imports = 1000

/** A host component with the conformance parts, made after the primitive is set. */
async function world() {
  const loaded = await loadAngular()
  const calls = new Map<string, number>()
  const primitive = defineConformancePrimitive(loaded.kernel, calls)
  loaded.subject.setPrimitive(primitive)
  const parts = await import(/* @vite-ignore */ `./primitive/parts/index.ts?own=${(imports += 1)}`)
  const instances: any[] = []
  const unwatch = loaded.kernel.watchInstances({
    kept: (instance) => {
      if (instance.primitive === primitive) instances.push(instance)
    },
  })
  const host = <T extends object>(template: string, state: T, extra: Type<unknown>[] = []) => {
    const definition = class {
      constructor() {
        Object.assign(this, state)
      }
    }
    Object.defineProperty(definition, 'name', { value: `Own${(imports += 1)}` })
    Component({
      selector: 'app-root',
      host: { 'data-own': String(imports) },
      imports: [...parts.Conformance, ...extra],
      template: `${template}<!--${imports}-->`,
    })(definition)
    return definition as Type<T>
  }
  return {
    ...loaded,
    primitive,
    parts,
    host,
    calls,
    instance: () => instances[instances.length - 1] as any,
    stop: unwatch,
  }
}

describe('Angular renderer', () => {
  describe('the consumer’s own attributes', () => {
    it('keeps the consumer’s id, [class] and attribute after a state change', async () => {
      const w = await world()
      const flag = signal('first')
      const App = w.host(
        `<span hamurConformanceRoot id="mine" data-own-attribute="kept" class="static" [class]="flag()" [className]="on"></span>`,
        {
          flag,
          on: (state: { checked: boolean }) => (state.checked ? 'part-on' : undefined),
        },
      )
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span')!
      expect(root.id).toBe('mine')
      expect(root.getAttribute('aria-checked')).toBe('false')
      expect(root.classList.contains('part-on')).toBe(false)
      w.instance().api.toggle()
      await settle()
      flag.set('second')
      await settle()
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(root.id).toBe('mine')
      expect(root.getAttribute('data-own-attribute')).toBe('kept')
      expect([...root.classList].slice().sort()).toEqual(['part-on', 'second', 'static'])
      w.instance().api.toggle()
      await settle()
      expect([...root.classList].slice().sort()).toEqual(['second', 'static'])
      w.stop()
    })

    it('writes class and style with classList and setProperty, keeping the consumer’s style', async () => {
      const w = await world()
      const App = w.host(
        `<span hamurConformanceRoot style="color: red" [styleFn]="style"></span>`,
        {
          style: (state: { checked: boolean }) =>
            state.checked ? { '--part': '1' } : { '--part': undefined },
        },
      )
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span') as HTMLElement
      expect(root.style.getPropertyValue('--part')).toBe('')
      w.instance().api.toggle()
      await settle()
      expect(root.style.getPropertyValue('--part')).toBe('1')
      expect(root.style.color).toBe('red')
      w.instance().api.toggle()
      await settle()
      expect(root.style.getPropertyValue('--part')).toBe('')
      expect(root.style.color).toBe('red')
      w.stop()
    })
  })

  describe('host bindings', () => {
    it('write the owned attributes, the names escape included, from the inputs', async () => {
      const w = await world()
      const orientation = signal('horizontal')
      const App = w.host(`<span hamurConformanceRoot [orientation]="orientation()"></span>`, {
        orientation,
      })
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span')!
      expect(root.getAttribute('aria-orientation')).toBe('horizontal')
      orientation.set('vertical')
      await settle()
      expect(root.getAttribute('aria-orientation')).toBe('vertical')
      expect(root.getAttribute('data-orientation')).toBe('vertical')
      w.stop()
    })
  })

  describe('the consumer’s [attr.x] bindings on an owned attribute', () => {
    it('win over the part’s, follow the binding and give way when it is null', async () => {
      const w = await world()
      const role = signal<string | null>('checkbox')
      const orientation = signal('horizontal')
      const App = w.host(
        `<span hamurConformanceRoot [attr.role]="role()" [orientation]="orientation()"></span>`,
        { role, orientation },
      )
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span')!
      expect(root.getAttribute('role')).toBe('checkbox')
      role.set('radio')
      await settle()
      expect(root.getAttribute('role')).toBe('radio')
      orientation.set('vertical')
      await settle()
      expect(root.getAttribute('role')).toBe('radio')
      expect(root.getAttribute('aria-orientation')).toBe('vertical')
      role.set(null)
      await settle()
      expect(root.getAttribute('role')).not.toBe('radio')
      w.stop()
    })
  })

  describe('outputs', () => {
    it('emit { checked, details } and stop the change when the handler cancels it', async () => {
      const w = await world()
      const seen: unknown[] = []
      const App = w.host(
        `<span hamurConformanceRoot (checkedChange)="change($event)" (click)="click($event)"></span>`,
        {
          change(event: { checked: boolean; details: { cancel(): void } }) {
            seen.push([event.checked, w.instance().state.checked])
            event.details.cancel()
          },
          click(event: Event) {
            seen.push(event)
          },
        },
      )
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span')!
      root.click()
      await settle()
      expect(seen[0]).toBeInstanceOf(MouseEvent)
      expect(seen[1]).toEqual([true, false])
      expect(root.getAttribute('aria-checked')).toBe('false')
      expect(w.instance().state.checked).toBe(false)
      w.stop()
    })

    it('write the value when the handler does not cancel', async () => {
      const w = await world()
      const change = vi.fn()
      const App = w.host(`<span hamurConformanceRoot (checkedChange)="change($event)"></span>`, {
        change,
      })
      const { container, flush: settle } = await render(App)
      container.querySelector('span')!.click()
      await settle()
      expect(change).toHaveBeenCalledTimes(1)
      expect(change.mock.calls[0][0].checked).toBe(true)
      expect(change.mock.calls[0][0].details.source).toBe('user')
      expect(container.querySelector('span')!.getAttribute('aria-checked')).toBe('true')
      w.stop()
    })

    it('keep a controlled value until the consumer writes it', async () => {
      const w = await world()
      const checked = signal(false)
      const App = w.host(
        `<span hamurConformanceRoot [checked]="checked()" (checkedChange)="checked.set($event.checked)"></span>`,
        { checked },
      )
      const { container, flush: settle } = await render(App)
      container.querySelector('span')!.click()
      await settle()
      expect(checked()).toBe(true)
      expect(container.querySelector('span')!.getAttribute('aria-checked')).toBe('true')
      w.stop()
    })
  })

  describe('zoneless change detection', () => {
    it('updates the host when a kernel notification fires from a timer, with no NG0600', async () => {
      const w = await world()
      const errors = vi.spyOn(console, 'error')
      const App = w.host(`<span hamurConformanceRoot></span>`, {})
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span')!
      expect(root.getAttribute('aria-checked')).toBe('false')
      const api = w.instance().api
      await new Promise<void>((done) => {
        setTimeout(() => {
          api.toggle()
          done()
        }, 0)
      })
      await settle()
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(errors.mock.calls.flat().join(' ')).not.toContain('NG0600')
      w.stop()
    })

    it('updates the host when a write is made while Angular evaluates a computed', async () => {
      const w = await world()
      const errors = vi.spyOn(console, 'error')
      const App = w.host(`<span hamurConformanceRoot></span>`, {})
      const { container, flush: settle } = await render(App)
      const root = container.querySelector('span')!
      const api = w.instance().api
      const writer = computed(() => {
        api.toggle()
        return 1
      })
      expect(() => writer()).not.toThrow()
      await settle()
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(errors.mock.calls.flat().join(' ')).not.toContain('NG0600')
      w.stop()
    })
  })

  describe('providePrimitive and injectPart', () => {
    it('gives a nested component, an @if and an ng-template the root’s instance', async () => {
      const w = await world()
      const { injectPrimitive } = w.renderer
      @Directive({ selector: '[probe]', host: { '[attr.data-seen]': 'seen()' } })
      class Probe {
        readonly instance = injectPrimitive(w.primitive as never)
        seen = () => String(this.instance === w.instance())
      }
      const App = w.host(
        `<span hamurConformanceRoot>
          @if (shown) { <i probe id="if"></i> }
          <ng-template #tpl><b probe id="tpl"></b></ng-template>
          <ng-container *ngTemplateOutlet="tpl" />
        </span>`,
        { shown: true },
        [Probe, (await import('@angular/common')).NgTemplateOutlet],
      )
      const { container } = await render(App)
      expect(container.querySelector('#if')!.getAttribute('data-seen')).toBe('true')
      expect(container.querySelector('#tpl')!.getAttribute('data-seen')).toBe('true')
      w.stop()
    })

    it('runs bind after the first render, and its cleanup when the part is destroyed', async () => {
      const log: string[] = []
      const loaded = await loadAngular()
      const { definePrimitive } = loaded.kernel
      const primitive = definePrimitive({
        name: 'bound',
        slots: (slot) => ({
          root: slot({
            attrs: { role: 'group' },
            bind: (el) => {
              log.push(`bind ${el.tagName}`)
              return () => log.push('cleanup')
            },
          }),
        }),
      })
      const { injectPart, providePrimitive } = loaded.renderer
      @Directive({
        selector: '[boundRoot]',
        providers: [providePrimitive(primitive as never)],
        host: { '[attr.role]': "part.attr('role')" },
      })
      class BoundRoot {
        protected readonly part = injectPart(primitive as never, 'root', this)
      }
      const App = Component({
        selector: 'app-root',
        host: { 'data-own': 'bound' },
        imports: [BoundRoot],
        template: `@if (shown()) { <section boundRoot></section> }`,
      })(
        class {
          readonly shown = signal(true)
        },
      ) as unknown as Type<{ shown: ReturnType<typeof signal<boolean>> }>
      const mounted = await render(App)
      expect(log).toEqual(['bind SECTION'])
      expect(mounted.container.querySelector('section')!.getAttribute('role')).toBe('group')
      mounted.component.shown.set(false)
      await flush()
      expect(log).toEqual(['bind SECTION', 'cleanup'])
    })
  })

  describe('presence', () => {
    it('takes an absent part out of the document and puts it back', async () => {
      const w = await world()
      const App = w.host(`<span hamurConformanceRoot><div hamurConformancePopup></div></span>`, {})
      const { container, flush: settle } = await render(App)
      expect(container.querySelector('[role="dialog"]')).toBe(null)
      expect(container.querySelector('span')!.innerHTML).toContain('<!--ConformancePopup-->')
      w.instance().api.setOpen(true)
      await settle()
      expect(container.querySelector('[role="dialog"]')).not.toBe(null)
      w.instance().api.setOpen(false)
      await settle()
      expect(container.querySelector('[role="dialog"]')).toBe(null)
      w.stop()
    })
  })

  describe('server rendering and hydration', () => {
    const template = `<span hamurConformanceRoot [defaultChecked]="true" orientation="vertical">
      <span hamurConformanceItem [key]="0"></span>
      <button hamurConformanceTrigger></button>
      <div hamurConformancePopup></div>
    </span>`

    it('writes the attributes and the references on the server', async () => {
      const w = await world()
      const App = w.host(template, {})
      const { html, messages } = await serverRender(App)
      expect(messages).toEqual([])
      const root = new DOMParser().parseFromString(html, 'text/html').querySelector('span')!
      expect(root.getAttribute('role')).toBe('switch')
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(root.getAttribute('data-orientation')).toBe('vertical')
      expect(root.getAttribute('data-platform')).toBe('server')
      const item = root.querySelector('[data-key], span')!
      expect(item.id).not.toBe('')
      w.stop()
    })

    it('hydrates with no NG0500, then applies the client key', async () => {
      const w = await world()
      const { html } = await serverRender(w.host(template, {}))
      const hydrated = await hydrate(w.host(template, {}), html)
      try {
        expect(hydrated.messages).toEqual([])
        expect(hydrated.stats).toMatch(/Angular hydrated \d+ component/)
        const root = document.querySelector('[role="switch"]')!
        await vi.waitFor(() => expect(root.getAttribute('data-platform')).toBe('browser'))
        expect(root.getAttribute('aria-checked')).toBe('true')
      } finally {
        hydrated.destroy()
      }
      w.stop()
    })
  })
})
