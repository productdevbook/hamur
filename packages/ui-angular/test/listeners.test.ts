import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Switch } from '../src/switch'
import { render, screen } from './helpers'

interface Added {
  target: EventTarget
  type: string
  capture: boolean
}

async function counted(run: () => Promise<unknown>) {
  const added: Added[] = []
  const original = EventTarget.prototype.addEventListener
  EventTarget.prototype.addEventListener = function (
    this: EventTarget,
    type: string,
    listener: any,
    options?: any,
  ) {
    added.push({ target: this, type, capture: options === true || options?.capture === true })
    return original.call(this, type, listener, options)
  } as typeof original
  try {
    await run()
  } finally {
    EventTarget.prototype.addEventListener = original
  }
  return added
}

describe('listeners of the Angular renderer', () => {
  it('adds at most one listener per type and phase on an element, and none on a part without handlers', async () => {
    @Component({
      imports: [Switch],
      template: `<span hamurSwitchRoot data-testid="root" (click)="a()" (click)="b()"
        ><span hamurSwitchThumb data-testid="thumb"></span
      ></span>`,
    })
    class Host {
      a() {}
      b() {}
    }
    const added = await counted(() => render(Host))
    const root = screen.getByTestId('root')
    const own = added.filter((entry) => entry.target === root)
    const keys = own.map((entry) => `${entry.type}:${entry.capture}`)
    expect(own.length).toBeGreaterThan(0)
    expect(keys.filter((key) => key === 'click:false').length).toBe(2)
    expect(keys.filter((key) => key === 'click:true').length).toBe(1)
    const capturing = keys.filter((key) => key.endsWith(':true'))
    expect(new Set(capturing).size).toBe(capturing.length)
    expect(added.filter((entry) => entry.target === screen.getByTestId('thumb'))).toEqual([])
  })

  it('adds no document listener and at most 18 listeners per Switch', async () => {
    @Component({
      imports: [Switch],
      template: `@for (n of items; track n) {
        <span hamurSwitchRoot><span hamurSwitchThumb></span></span>
      }`,
    })
    class Host {
      items = Array.from({ length: 20 }, (_, index) => index)
    }
    const added = await counted(() => render(Host))
    expect(added.filter((entry) => entry.target === document)).toEqual([])
    expect(added.length / 20).toBeLessThanOrEqual(18)
  })
})
