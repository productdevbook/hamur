import { Component, Directive, ElementRef, inject, signal, viewChild } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { CSPProvider, injectCSP } from '../src/csp-provider'
import { createBaseUiId } from '../src/internals/ids'
import { useInlineStyle } from '../src/internals/inlineStyle'
import { flush, render, screen } from './helpers'

const CLASS_NAME = 'base-ui-disable-scrollbar'

/** A part that renders an inline `<style>`, as upstream's ScrollArea and Select do. */
@Directive({ selector: '[testStyled]' })
class Styled {
  constructor() {
    useInlineStyle({
      element: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      css: `.${CLASS_NAME}{scrollbar-width:none}.${CLASS_NAME}::-webkit-scrollbar{display:none}`,
    })
  }
}

@Directive({ selector: '[testProbe]', exportAs: 'testProbe' })
class Probe {
  readonly csp = injectCSP()
}

function queryStyle() {
  return (
    Array.from(document.querySelectorAll('style')).find((element) =>
      element.textContent?.includes(`.${CLASS_NAME}`),
    ) ?? null
  )
}

describe('CSPProvider smoke', () => {
  it('does not render inline style tags when disableStyleElements is true', async () => {
    @Component({
      imports: [CSPProvider, Styled],
      template: `<ng-container hamurCSPProvider disableStyleElements
        ><div testStyled></div
      ></ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(queryStyle()).toBeNull()
  })

  it('applies nonce to inline style tags', async () => {
    @Component({
      imports: [CSPProvider, Styled],
      template: `<ng-container hamurCSPProvider nonce="test-nonce"
        ><div testStyled></div
      ></ng-container>`,
    })
    class Host {}
    await render(Host)
    const style = queryStyle()
    expect(style).not.toBeNull()
    expect(style).toHaveAttribute('nonce', 'test-nonce')
  })

  it('renders inline style tags, without a nonce, by default', async () => {
    @Component({ imports: [Styled], template: `<div testStyled></div>` })
    class Host {}
    await render(Host)
    const style = queryStyle()
    expect(style).not.toBeNull()
    expect(style).not.toHaveAttribute('nonce')
  })

  it('removes the style tag when the part is destroyed', async () => {
    @Component({ imports: [Styled], template: `<div testStyled></div>` })
    class Host {}
    const result = await render(Host)
    expect(queryStyle()).not.toBeNull()
    result.unmount()
    expect(queryStyle()).toBeNull()
  })

  it('follows the inputs', async () => {
    const disabled = signal(false)
    const nonce = signal<string | undefined>('a')
    @Component({
      imports: [CSPProvider, Styled],
      template: `<ng-container
        hamurCSPProvider
        [nonce]="nonce()"
        [disableStyleElements]="disabled()"
        ><div testStyled></div
      ></ng-container>`,
    })
    class Host {
      disabled = disabled
      nonce = nonce
    }
    await render(Host)
    expect(queryStyle()).toHaveAttribute('nonce', 'a')
    nonce.set('b')
    await flush()
    expect(queryStyle()).toHaveAttribute('nonce', 'b')
    disabled.set(true)
    await flush()
    expect(queryStyle()).toBeNull()
    disabled.set(false)
    await flush()
    expect(queryStyle()).toHaveAttribute('nonce', 'b')
  })

  it('replaces the configuration of an outer provider instead of merging it', async () => {
    @Component({
      imports: [CSPProvider, Probe],
      template: `<div testProbe #none="testProbe"></div>
        <ng-container hamurCSPProvider nonce="outer" disableStyleElements>
          <div testProbe #outer="testProbe"></div>
          <ng-container hamurCSPProvider nonce="inner">
            <div testProbe #inner="testProbe"></div>
          </ng-container>
        </ng-container>`,
    })
    class Host {
      readonly none = viewChild.required<Probe>('none')
      readonly outer = viewChild.required<Probe>('outer')
      readonly inner = viewChild.required<Probe>('inner')
    }
    const { component } = await render(Host)
    expect(component.none().csp()).toEqual({ disableStyleElements: false })
    expect(component.outer().csp()).toEqual({ nonce: 'outer', disableStyleElements: true })
    // Not `{ nonce: 'inner', disableStyleElements: true }`.
    expect(component.inner().csp()).toEqual({ nonce: 'inner', disableStyleElements: false })
  })

  it('renders no element of its own', async () => {
    @Component({
      imports: [CSPProvider],
      template: `<ng-container hamurCSPProvider nonce="abc"><span></span></ng-container>`,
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
      imports: [CSPProvider, Identified],
      template: `<ng-container hamurCSPProvider nonce="a"
        ><ng-container hamurCSPProvider disableStyleElements
          ><span testId data-testid="below"></span></ng-container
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
