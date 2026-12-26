/**
 * Every composition in `ssr/compositions.ts` renders on the server (`@angular/platform-server`
 * `renderApplication`) and hydrates (`provideClientHydration`) in this document.
 */
import { Component, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Autocomplete } from '../src/autocomplete'
import { Combobox } from '../src/combobox'
import { CurrencyInput } from '../src/currency-input'
import { MaskedInput } from '../src/masked-input'
import { OTPField } from '../src/otp-field'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { SaveBar } from '../src/save-bar'
import { ReasoningDisclosure } from '../src/reasoning-disclosure'
import { PaymentCard } from '../src/payment-card'
import { Select } from '../src/select'
import { TextareaAutosize } from '../src/textarea-autosize'
import { PRESENCE, compositions } from './ssr/compositions'
import {
  appMarkup,
  clientRender,
  hydrate,
  normalizeMarkup,
  normalizeStyles,
  putServerHtml,
  serverRender,
  stripHydrationMarkers,
} from './ssr/harness'

const cases = Object.entries(compositions).map(([name, root]) => ({ name, root }))

describe('server rendering and hydration', () => {
  it('preserves an initial blank line in a textarea', async () => {
    @Component({
      selector: 'app-root',
      imports: [TextareaAutosize],
      template: '<textarea hamurTextareaAutosize [defaultValue]="draft"></textarea>',
    })
    class Root {
      draft = '\nSecond line'
    }
    const { html } = await serverRender(Root)
    const page = new DOMParser().parseFromString(html, 'text/html')
    expect(page.querySelector('textarea')!.value).toBe('\nSecond line')
  })

  it.each(cases)(
    '$name hydrates without a mismatch and keeps the server markup',
    async ({ root }) => {
      const server = await serverRender(root)
      expect(server.messages).toEqual([])
      const hydrated = await hydrate(root, server.html)
      try {
        // No NG0500-family error or warning, and no warning of a part.
        expect(hydrated.messages).toEqual([])
        // Hydration claimed the server's nodes instead of rendering again.
        expect(hydrated.stats).toMatch(
          /Angular hydrated \d+ component\(s\) and [1-9]\d* node\(s\), 0 component\(s\) were skipped/,
        )
        // The render that hydrates leaves the server's markup byte for byte, but for how each DOM
        // serializes a style the client writes again.
        expect(normalizeStyles(stripHydrationMarkers(hydrated.firstRender))).toBe(
          normalizeStyles(appMarkup(server.html)),
        )
      } finally {
        hydrated.destroy()
      }
    },
  )

  it('hydrates a part that takes out its own host as the first of a template', async () => {
    const server = await serverRender(compositions.presence)
    expect(server.html).toContain('<!--PresencePresence-->')
    // The browser parsed the page before the library's modules run: load a copy of them now.
    putServerHtml(server.html)
    vi.resetModules()
    const { Component: FreshComponent } = await import('@angular/core')
    const { Presence } = await import('../src/presence')
    expect(document.body.innerHTML).not.toContain('<!--PresencePresence-->')
    const { hydrate: hydrateFresh } = await import('./ssr/harness')
    const Root = class {
      readonly name = 'root'
    }
    FreshComponent({ selector: 'app-root', imports: [Presence], template: PRESENCE })(Root)
    const hydrated = await hydrateFresh(Root, null)
    try {
      expect(hydrated.messages).toEqual([])
      expect(hydrated.stats).toMatch(/Angular hydrated \d+ component\(s\) and [1-9]\d* node\(s\)/)
      expect(normalizeStyles(stripHydrationMarkers(hydrated.firstRender))).toBe(
        normalizeStyles(appMarkup(server.html)),
      )
    } finally {
      hydrated.destroy()
    }
  })

  it.each(cases)('$name ends hydrated as a client render does', async ({ root }) => {
    const { html } = await serverRender(root)
    const hydrated = await hydrate(root, html)
    // A part that entered carries `data-starting-style` until the next frame, as in `clientRender`.
    await new Promise((resolve) => setTimeout(resolve, 50))
    const markup = stripHydrationMarkers(document.querySelector('app-root')!.innerHTML)
    hydrated.destroy()
    // Attribute order aside: a hydrated element keeps the server's order.
    expect(normalizeMarkup(markup)).toBe(normalizeMarkup(await clientRender(root)))
  })

  // Upstream's `hydrates a detached trigger from the stable fallback store`, on the nodes Angular
  // hydrates (the neutral layer renders new nodes when hydrating, so it cannot hold the trigger).
  it.each([{ name: 'dialog' }, { name: 'tooltip' }])(
    'hydrates a detached $name trigger from the stable fallback store',
    async ({ name }) => {
      const root = compositions[`${name} (detached trigger, open)`]
      const { html } = await serverRender(root)
      // The root never attaches to the handle on the server, so the trigger renders closed.
      expect(appMarkup(html)).toContain('id="trigger"')
      expect(appMarkup(html)).not.toContain('data-popup-open')
      const hydrated = await hydrate(root, html)
      try {
        // Nor in the render that hydrates.
        expect(hydrated.firstRender).not.toContain('data-popup-open')
        const trigger = document.getElementById('trigger')!
        await vi.waitFor(() => expect(trigger.hasAttribute('data-popup-open')).toBe(true))
      } finally {
        hydrated.destroy()
      }
    },
  )

  // The text a value part rendered on the server is not the template's own content: once
  // hydrated, the part keeps writing the value.
  it.each([
    {
      name: 'Select.Value',
      imports: [Select],
      template: `
        <ng-container hamurSelectRoot [items]="items" [value]="value()">
          <button hamurSelectTrigger><span hamurSelectValue placeholder="Pick a fruit" id="value"></span></button>
        </ng-container>
        <p>after</p>
      `,
      initial: 'Pick a fruit',
      next: 'banana',
      expected: 'Banana',
    },
    {
      name: 'Combobox.Value on a span',
      imports: [Combobox],
      template: `
        <ng-container hamurComboboxRoot [items]="items" [value]="value()">
          <input hamurComboboxInput />
          <p id="value">Value: <span hamurComboboxValue placeholder="none"></span></p>
        </ng-container>
      `,
      initial: 'Value: none',
      next: 'banana',
      expected: 'Value: Banana',
    },
    {
      name: 'Combobox.Value on an ng-container',
      imports: [Combobox],
      template: `
        <ng-container hamurComboboxRoot [items]="items" [value]="value()">
          <input hamurComboboxInput />
          <p id="value">Value: <ng-container hamurComboboxValue placeholder="none"></ng-container></p>
        </ng-container>
      `,
      initial: 'Value: none',
      next: 'banana',
      expected: 'Value: Banana',
    },
    {
      name: 'Combobox.Value of a multiple combobox on an ng-container',
      imports: [Combobox],
      template: `
        <ng-container
          hamurComboboxRoot
          [multiple]="true"
          [items]="items"
          [value]="value() === null ? ['apple', 'banana'] : [value()]"
        >
          <input hamurComboboxInput />
          <p id="value">Value: <ng-container hamurComboboxValue></ng-container>.</p>
        </ng-container>
      `,
      initial: 'Value: Apple, Banana.',
      next: 'banana',
      expected: 'Value: Banana.',
    },
    {
      name: 'Autocomplete.Value on an ng-container',
      imports: [Autocomplete],
      template: `
        <ng-container hamurAutocompleteRoot [items]="['apple', 'banana']" [value]="value() ?? 'ap'">
          <input hamurAutocompleteInput />
          <p id="value">Text: <ng-container hamurAutocompleteValue></ng-container></p>
        </ng-container>
      `,
      initial: 'Text: ap',
      next: 'ban',
      expected: 'Text: ban',
    },
  ])(
    '$name follows the value after hydration',
    async ({ imports, template, initial, next, expected }) => {
      class Root {
        items = [
          { value: 'apple', label: 'Apple' },
          { value: 'banana', label: 'Banana' },
        ]
        value = signal<string | null>(null)
      }
      Component({ selector: 'app-root', imports, template })(Root)
      const root: Type<unknown> = Root
      const { html } = await serverRender(root)
      const hydrated = await hydrate(root, html)
      try {
        expect(hydrated.messages).toEqual([])
        const element = document.getElementById('value')!
        expect(element.textContent).toBe(initial)
        ;(hydrated.app.components[0].instance as Root).value.set(next)
        await hydrated.app.whenStable()
        expect(element.textContent).toBe(expected)
      } finally {
        hydrated.destroy()
      }
    },
  )

  // Upstream's Masked Input `conforms a text set in the server-rendered Input before hydration`,
  // on the Input Angular hydrates (the neutral layer renders a new Input when hydrating).
  it('conforms a Masked Input text set before hydration and reports it once with input-change', async () => {
    @Component({
      selector: 'app-root',
      imports: [MaskedInput],
      template: `
        <div
          hamurMaskedInputRoot
          name="phone"
          mask="(999) 999-9999"
          (valueChange)="changes.push($event)"
        >
          <input hamurMaskedInputInput data-testid="masked" />
        </div>
      `,
    })
    class Root {
      changes: { value: string; details: { reason: string } }[] = []
    }
    const { html } = await serverRender(Root)
    const hydrated = await hydrate(Root, html, () => {
      const element = document.querySelector('[data-testid="masked"]') as HTMLInputElement
      element.value = '617 253 5702'
    })
    try {
      const { changes } = hydrated.app.components[0].instance as Root
      expect(changes.map((change) => change.value)).toEqual(['6172535702'])
      expect(changes.map((change) => change.details.reason)).toEqual(['input-change'])
      expect((document.querySelector('[data-testid="masked"]') as HTMLInputElement).value).toBe(
        '(617) 253-5702',
      )
    } finally {
      hydrated.destroy()
    }
  })

  // Payment Card's `takes text put in the number before hydration`, for the same reason.
  it('takes a card number filled in before hydration and reports it once with input-change', async () => {
    @Component({
      selector: 'app-root',
      imports: [PaymentCard],
      template: `
        <div hamurPaymentCardRoot>
          <input hamurPaymentCardNumber data-testid="card" (valueChange)="changes.push($event)" />
        </div>
      `,
    })
    class Root {
      changes: { value: string; details: { reason: string } }[] = []
    }
    const { html } = await serverRender(Root)
    const input = () => document.querySelector('[data-testid="card"]') as HTMLInputElement
    const hydrated = await hydrate(Root, html, () => {
      input().value = '4111-1111-1111-1111'
    })
    try {
      const { changes } = hydrated.app.components[0].instance as Root
      expect(changes.map((change) => change.value)).toEqual(['4111111111111111'])
      expect(changes.map((change) => change.details.reason)).toEqual(['input-change'])
      expect(input().value).toBe('4111 1111 1111 1111')
    } finally {
      hydrated.destroy()
    }
  })

  // Upstream's Currency Input `reads a text typed into the server-rendered Input before
  // hydration`, on the Input Angular hydrates (the neutral layer renders a new Input when hydrating).
  it('reads a Currency Input text typed before hydration and reports it once with input-change', async () => {
    @Component({
      selector: 'app-root',
      imports: [CurrencyInput],
      template: `
        <div
          hamurCurrencyInputRoot
          name="price"
          currency="USD"
          locale="en-US"
          min="0"
          (valueChange)="changes.push($event)"
        >
          <input hamurCurrencyInputInput data-testid="currency" />
        </div>
      `,
    })
    class Root {
      changes: { value: string | null; details: { reason: string } }[] = []
    }
    const { html } = await serverRender(Root)
    const hydrated = await hydrate(Root, html, () => {
      const element = document.querySelector('[data-testid="currency"]') as HTMLInputElement
      element.value = '1234'
    })
    try {
      const { changes } = hydrated.app.components[0].instance as Root
      const element = document.querySelector('[data-testid="currency"]') as HTMLInputElement
      const hidden = element.parentElement!.lastElementChild as HTMLInputElement
      expect(changes.map((change) => change.value)).toEqual(['1234'])
      expect(changes.map((change) => change.details.reason)).toEqual(['input-change'])
      expect(hidden.value).toBe('1234')
    } finally {
      hydrated.destroy()
    }
  })

  // On the input Angular hydrates (the neutral layer renders a new one when hydrating).
  it('shows a Save Bar for a text typed before hydration', async () => {
    @Component({
      selector: 'app-root',
      imports: [Field, Form, SaveBar],
      template: `
        <form hamurForm id="profile">
          <div hamurFieldRoot name="name">
            <input hamurFieldControl defaultValue="Ada" data-testid="name" />
          </div>
        </form>
        <ng-container hamurSaveBarRoot [forms]="['profile']">
          <div hamurSaveBarBar data-testid="bar"></div>
          <div hamurSaveBarStatus></div>
        </ng-container>
      `,
    })
    class Root {}
    const { html } = await serverRender(Root)
    const input = () => document.querySelector('[data-testid="name"]') as HTMLInputElement
    const bar = () => document.querySelector('[data-testid="bar"]')!
    const hydrated = await hydrate(Root, html, () => {
      input().value = 'Typed'
    })
    try {
      await vi.waitFor(() => expect(bar().hasAttribute('data-dirty')).toBe(true))
      input().value = 'Ada'
      input().dispatchEvent(new Event('input', { bubbles: true }))
      await vi.waitFor(() => expect(bar().hasAttribute('data-dirty')).toBe(false))
    } finally {
      hydrated.destroy()
    }
  })

  // The shared `is at its end: false, for a reader who scrolled before hydration`, on the Viewport
  // Angular hydrates (the neutral layer renders a new one when hydrating).
  it('leaves a Reasoning Disclosure scrolled before hydration where it is', async () => {
    @Component({
      selector: 'app-root',
      imports: [ReasoningDisclosure],
      template: `
        <div hamurReasoningDisclosureRoot status="running">
          <button hamurReasoningDisclosureTrigger>Thinking</button>
          <div hamurReasoningDisclosurePanel>
            <div hamurReasoningDisclosureViewport data-testid="viewport">Reading the question.</div>
          </div>
        </div>
      `,
    })
    class Root {}
    const viewport = () => document.querySelector('[data-testid="viewport"]') as HTMLElement
    const { html } = await serverRender(Root)
    const heights = [
      vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100),
      vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(400),
    ]
    const read = await hydrate(Root, html, () => {
      viewport().scrollTop = 50
    })
    try {
      expect(viewport().scrollTop).toBe(50)
      expect(viewport().hasAttribute('data-following')).toBe(false)
    } finally {
      read.destroy()
    }
    const untouched = await hydrate(Root, html)
    try {
      expect(viewport().scrollTop).toBe(300)
      expect(viewport().hasAttribute('data-following')).toBe(true)
    } finally {
      untouched.destroy()
      for (const height of heights) height.mockRestore()
    }
  })

  it.each([
    { name: 'section-nav', part: 'section-nav-indicator', width: '--active-link-width' },
    {
      name: 'tabs (before hydration)',
      part: 'tabs-indicator',
      width: '--active-tab-width',
      next: '[role="tab"]:not([data-active])',
    },
    {
      name: 'segment-group (before hydration)',
      part: 'segment-group-indicator',
      width: '--active-segment-width',
      next: '[role="radio"]:not([data-checked])',
    },
  ])('moves the Indicator of $name off the place its script gave it', async (row) => {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(80)
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40)
    const root = compositions[row.name]
    const { html } = await serverRender(root)
    const find = () => document.querySelector<HTMLElement>(`[data-slot="${row.part}"]`)!
    const hydrated = await hydrate(root, html, () => {
      find().style.setProperty(row.width, '54px')
      find().removeAttribute('hidden')
    })
    try {
      await vi.waitFor(() => expect(find().style.getPropertyValue(row.width)).toBe('80px'))
      expect(find().hidden).toBe(false)
      if (row.next) {
        width.mockReturnValue(120)
        document.querySelector<HTMLElement>(row.next)!.click()
        await vi.waitFor(() => expect(find().style.getPropertyValue(row.width)).toBe('120px'))
      }
    } finally {
      hydrated.destroy()
      width.mockRestore()
      height.mockRestore()
    }
  })

  // Angular writes a template listener's `jsaction` when it serializes the server DOM, after every
  // attribute the parts wrote. An attribute read from an input (`aria-label` on an OTP slot) that
  // the hydrating part took out and wrote again ended up after it.
  it('keeps the server order of the attributes read from inputs', async () => {
    @Component({
      selector: 'app-root',
      imports: [OTPField],
      template: ` <div hamurOtpFieldRoot [length]="3" aria-describedby="hint" (focusin)="noop()">
          <input hamurOtpFieldInput (focus)="noop()" />
          <input hamurOtpFieldInput aria-label="Character 2 of 3" (focus)="noop()" />
          <input hamurOtpFieldInput [aria-label]="'Character 3 of 3'" (focus)="noop()" />
        </div>
        <p id="hint">Three digits</p>`,
    })
    class Root {
      noop() {}
    }
    const server = await serverRender(Root)
    expect(server.messages).toEqual([])
    expect(appMarkup(server.html)).toContain('aria-label="Character 3 of 3"')
    const hydrated = await hydrate(Root, server.html)
    try {
      expect(hydrated.messages).toEqual([])
      expect(normalizeStyles(stripHydrationMarkers(hydrated.firstRender))).toBe(
        normalizeStyles(appMarkup(server.html)),
      )
    } finally {
      hydrated.destroy()
    }
  })

  // A page whose first Base UI part comes before any other part: the restore has to be done when
  // the library loads, because Angular locates an `ng-container`'s nodes and a host before the
  // first part is created.
  it.each(
    [
      'date-picker (first part of the page)',
      'date-field (in an ng-container, first part of the page)',
      'date-picker (in an ng-container, first part of the page)',
      'date-field',
      'date-range-picker',
      'time-field',
      'month-picker',
      'accordion',
      'checkbox',
      'number-field',
      'tree-select',
      'tags-input',
      'editable',
    ].map((name) => ({ name })),
  )('hydrates $name as the first part of the page', async ({ name }) => {
    const server = await serverRender(compositions[name])
    putServerHtml(server.html)
    const parsed = document.body.innerHTML
    vi.resetModules()
    // The second copy of a component class collides with the first one's id (NG0912), a warning
    // of the test's module reset only.
    const fresh = await import('./ssr/compositions')
    expect(document.body.innerHTML).not.toBe(parsed)
    const { hydrate: hydrateFresh } = await import('./ssr/harness')
    const hydrated = await hydrateFresh(fresh.compositions[name], null)
    try {
      expect(hydrated.messages.filter((message) => !message.includes('NG0912'))).toEqual([])
      expect(hydrated.stats).toMatch(/Angular hydrated \d+ component\(s\) and [1-9]\d* node\(s\)/)
      expect(normalizeStyles(stripHydrationMarkers(hydrated.firstRender))).toBe(
        normalizeStyles(appMarkup(server.html)),
      )
    } finally {
      hydrated.destroy()
    }
  })
})
