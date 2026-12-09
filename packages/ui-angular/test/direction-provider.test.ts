import { Component, Directive, ElementRef, effect, inject, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { DirectionProvider, useDirection } from '../src/direction-provider'
import type { TextDirection } from '../src/direction-provider'
import { createBaseUiId } from '../src/internals/ids'
import { flush, render, screen } from './helpers'

@Directive({ selector: '[testProbe]' })
class Probe {
  constructor() {
    const direction = useDirection()
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    effect(() => {
      element.textContent = direction()
    })
  }
}

describe('DirectionProvider smoke', () => {
  it('defaults useDirection to ltr outside a provider', async () => {
    @Component({ imports: [Probe], template: `<span testProbe data-testid="d"></span>` })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('d')).toHaveTextContent('ltr')
  })

  it('provides the configured direction to descendants and follows the input', async () => {
    const direction = signal<TextDirection | undefined>('rtl')
    @Component({
      imports: [DirectionProvider, Probe],
      template: `<ng-container hamurDirectionProvider [direction]="direction()"
        ><span testProbe data-testid="d"></span
      ></ng-container>`,
    })
    class Host {
      direction = direction
    }
    await render(Host)
    expect(screen.getByTestId('d')).toHaveTextContent('rtl')
    direction.set('ltr')
    await flush()
    expect(screen.getByTestId('d')).toHaveTextContent('ltr')
    direction.set('rtl')
    await flush()
    expect(screen.getByTestId('d')).toHaveTextContent('rtl')
  })

  it('reads ltr from a provider that sets no direction', async () => {
    @Component({
      imports: [DirectionProvider, Probe],
      template: `<ng-container hamurDirectionProvider [direction]="undefined"
        ><span testProbe data-testid="d"></span
      ></ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('d')).toHaveTextContent('ltr')
  })

  it('uses the innermost provider', async () => {
    @Component({
      imports: [DirectionProvider, Probe],
      template: `<ng-container hamurDirectionProvider direction="rtl"
        ><span testProbe data-testid="outer"></span
        ><ng-container hamurDirectionProvider direction="ltr"
          ><span testProbe data-testid="inner"></span></ng-container
      ></ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('outer')).toHaveTextContent('rtl')
    expect(screen.getByTestId('inner')).toHaveTextContent('ltr')
  })

  it('renders no element of its own', async () => {
    @Component({
      imports: [DirectionProvider, Probe],
      template: `<ng-container hamurDirectionProvider direction="rtl"
        ><span testProbe></span
      ></ng-container>`,
    })
    class Host {}
    const { container } = await render(Host)
    expect(container.children).toHaveLength(1)
    expect(container.firstElementChild?.tagName).toBe('SPAN')
  })

  it('does not change the ids below it', async () => {
    @Directive({ selector: '[testId]' })
    class Identified {
      constructor() {
        inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.id = createBaseUiId()
      }
    }
    @Component({
      imports: [DirectionProvider, Identified],
      template: `<ng-container hamurDirectionProvider direction="rtl"
        ><ng-container hamurDirectionProvider><span testId data-testid="below"></span></ng-container
      ></ng-container>`,
    })
    class Below {}
    @Component({ imports: [Identified], template: `<span testId data-testid="plain"></span>` })
    class Plain {}
    await render(Below)
    const below = screen.getByTestId('below').id
    await render(Plain)
    expect(screen.getByTestId('plain').id).toBe(below)
  })
})
