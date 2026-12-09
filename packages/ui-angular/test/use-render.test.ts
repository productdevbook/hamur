import { Component, Directive, ElementRef, inject, input, signal, viewChild } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { useRender } from '../src/use-render'
import type { UseRenderRef } from '../src/use-render'
import { flush, render, screen } from './helpers'

@Directive({ selector: '[testRender]', exportAs: 'testRender' })
class TestRender {
  readonly state = input<Record<string, any> | undefined>(undefined)
  readonly mapping = input<any>(undefined)
  readonly props = input<Record<string, any> | undefined>(undefined)
  readonly enabled = input<boolean | undefined>(undefined)
  readonly refs = input<UseRenderRef<HTMLElement>[] | undefined>(undefined)
  readonly element = useRender({
    state: () => this.state(),
    stateAttributesMapping: () => this.mapping(),
    props: () => this.props(),
    enabled: () => this.enabled(),
    ref: this.refs,
  })
}

describe('useRender smoke', () => {
  it('keeps the class the template wrote when className is unspecified', async () => {
    @Component({
      imports: [TestRender],
      template: `<span
        class="my-span"
        testRender
        [props]="{ className: undefined }"
        data-testid="el"
      ></span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('el')).toHaveAttribute('class', 'my-span')
  })

  it('joins the className of the props with the class of the template', async () => {
    @Component({
      imports: [TestRender],
      template: `<span
        class="my-span"
        testRender
        [props]="{ className: 'extra' }"
        data-testid="el"
      ></span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('el')).toHaveClass('my-span', 'extra')
  })

  it('gives every ref the element and clears them when destroyed', async () => {
    const objectRef = { current: null as HTMLElement | null }
    const calls: (HTMLElement | null)[] = []
    const functionRef = (element: HTMLElement | null) => calls.push(element)
    @Component({
      imports: [TestRender],
      template: `<span testRender [refs]="refs" data-testid="el"></span>`,
    })
    class Host {
      refs = [objectRef, functionRef]
    }
    const result = await render(Host)
    const element = screen.getByTestId('el')
    expect(objectRef.current).toBe(element)
    expect(calls).toEqual([element])
    result.unmount()
    expect(objectRef.current).toBeNull()
    expect(calls).toEqual([element, null])
  })

  it('converts the state to data attributes, which the props override', async () => {
    const state = signal<Record<string, unknown>>({ active: true, index: 42, count: 0 })
    @Component({
      imports: [TestRender],
      template: `<button
        testRender
        [state]="state()"
        [props]="{ id: 'submit', 'data-index': '1' }"
        data-testid="el"
      ></button>`,
    })
    class Host {
      state = state
    }
    await render(Host)
    const element = screen.getByTestId('el')
    expect(element).toHaveAttribute('data-active', '')
    expect(element).toHaveAttribute('id', 'submit')
    expect(element).toHaveAttribute('data-index', '1')
    expect(element).not.toHaveAttribute('data-count')
    state.set({ active: false, index: 42 })
    await flush()
    expect(element).not.toHaveAttribute('data-active')
  })

  it('applies a custom stateAttributesMapping', async () => {
    @Component({
      imports: [TestRender],
      template: `<button testRender [state]="state" [mapping]="mapping" data-testid="el"></button>`,
    })
    class Host {
      state = { isActive: true, itemCount: 5 }
      mapping = {
        isActive: (value: boolean) => (value ? { 'data-is-active': '' } : null),
        itemCount: (value: number) => ({ 'data-item-count': value.toString() }),
      }
    }
    await render(Host)
    const element = screen.getByTestId('el')
    expect(element).toHaveAttribute('data-is-active', '')
    expect(element).toHaveAttribute('data-item-count', '5')
  })

  it('removes what it applied and returns null while enabled is false', async () => {
    const enabled = signal(true)
    @Component({
      imports: [TestRender],
      template: `<span
        testRender
        #r="testRender"
        [enabled]="enabled()"
        [state]="{ active: true }"
        [props]="{ id: 'x' }"
        data-testid="el"
      ></span>`,
    })
    class Host {
      enabled = enabled
      readonly directive = viewChild.required<TestRender>('r')
    }
    const { component } = await render(Host)
    const element = screen.getByTestId('el')
    expect(element).toHaveAttribute('data-active', '')
    expect(component.directive().element()).toBe(element)
    enabled.set(false)
    await flush()
    expect(element).not.toHaveAttribute('data-active')
    expect(element).not.toHaveAttribute('id')
    expect(component.directive().element()).toBeNull()
  })

  it('applies to an element it is given instead of the host', async () => {
    let target: HTMLElement | undefined
    @Directive({ selector: '[testOther]' })
    class Other {
      constructor() {
        target = document.createElement('i')
        useRender({ element: target, props: { id: 'other' }, state: { on: true } })
        inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.append(target)
      }
    }
    @Component({ imports: [Other], template: `<div testOther data-testid="el"></div>` })
    class Host {}
    await render(Host)
    expect(target).toHaveAttribute('id', 'other')
    expect(target).toHaveAttribute('data-on', '')
    expect(screen.getByTestId('el')).not.toHaveAttribute('id')
  })
})
