import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { Switch } from '../src/switch'
import { render, screen } from './helpers'

const switchElement = () => screen.getByRole('switch')

describe('Switch in a Field: `aria-labelledby` through the `fieldLabel` reference', () => {
  it("names the Field label's generated id", async () => {
    @Component({
      imports: [Field, Switch],
      template: `
        <div hamurFieldRoot>
          <label hamurFieldLabel>Notifications</label>
          <span hamurSwitchRoot></span>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    const label = screen.getByText('Notifications')
    expect(label.id).not.toBe('')
    expect(switchElement()).toHaveAttribute('aria-labelledby', label.id)
  })

  it("names the author's id on the Field label", async () => {
    @Component({
      imports: [Field, Switch],
      template: `
        <div hamurFieldRoot>
          <label hamurFieldLabel id="author-label">Notifications</label>
          <span hamurSwitchRoot></span>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    expect(switchElement()).toHaveAttribute('aria-labelledby', 'author-label')
  })

  it('has no `aria-labelledby` in a Field without a label', async () => {
    @Component({
      imports: [Field, Switch],
      template: `
        <div hamurFieldRoot>
          <span hamurSwitchRoot></span>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    expect(switchElement()).not.toHaveAttribute('aria-labelledby')
  })

  it('drops the reference when the label leaves', async () => {
    @Component({
      imports: [Field, Switch],
      template: `
        <div hamurFieldRoot>
          @if (label()) {
            <label hamurFieldLabel id="author-label">Notifications</label>
          }
          <span hamurSwitchRoot></span>
        </div>
      `,
    })
    class Host {
      label = signal(true)
    }
    const { component, flush } = await render(Host)
    expect(switchElement()).toHaveAttribute('aria-labelledby', 'author-label')
    component.label.set(false)
    await flush()
    expect(switchElement()).not.toHaveAttribute('aria-labelledby')
  })

  it("names the Field description's id beside the author's own", async () => {
    @Component({
      imports: [Field, Switch],
      template: `
        <div hamurFieldRoot>
          <span hamurSwitchRoot aria-describedby="external"></span>
          <p hamurFieldDescription id="description">Sent once a week</p>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    expect(switchElement()).toHaveAttribute('aria-describedby', 'external description')
  })
})
