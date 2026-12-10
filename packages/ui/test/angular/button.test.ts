import { Component, signal } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button, buttonVariants } from '../../angular/button/button.ts'
import { buttonVariants as sharedButtonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

type Variant = 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'
type Size = 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg'

const variant = signal<Variant>('default')
const size = signal<Size>('default')

@Component({
  imports: [Button],
  template: `<button uiButton [variant]="variant()" [size]="size()">Save</button>`,
})
class Bound {
  variant = variant
  size = size
}

async function renderButton(component: new () => unknown = Bound) {
  const { host } = await render(component as new () => object)
  return host.firstElementChild as HTMLElement
}

describe('Button', () => {
  it('re-exports the shared buttonVariants', () => {
    expect(buttonVariants).toBe(sharedButtonVariants)
  })

  it('renders a Base UI button with data-slot and the default variant classes', async () => {
    @Component({ imports: [Button], template: `<button uiButton>Save</button>` })
    class Plain {}
    const button = await renderButton(Plain)
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('data-slot', 'button')
    expect(classes(button)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'default', size: 'default' }))),
    )
    expect(button).toHaveTextContent('Save')
  })

  it.each(
    (['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const).map((value) => ({
      value,
    })),
  )('applies variant="$value"', async ({ value }) => {
    variant.set(value)
    size.set('default')
    const button = await renderButton()
    expect(classes(button)).toEqual(classesOf(cn(buttonVariants({ variant: value }))))
  })

  it.each(
    (['default', 'xs', 'sm', 'lg', 'icon', 'icon-xs', 'icon-sm', 'icon-lg'] as const).map(
      (value) => ({ value }),
    ),
  )('applies size="$value"', async ({ value }) => {
    variant.set('default')
    size.set(value)
    const button = await renderButton()
    expect(classes(button)).toEqual(classesOf(cn(buttonVariants({ size: value }))))
  })

  it('follows a changed variant', async () => {
    variant.set('default')
    size.set('default')
    const button = await renderButton()
    expect(button).toHaveClass('bg-primary')
    variant.set('outline')
    await flush()
    expect(classes(button)).toEqual(classesOf(cn(buttonVariants({ variant: 'outline' }))))
    expect(button).not.toHaveClass('bg-primary')
  })

  it('merges a class with cn, the later class winning a conflict', async () => {
    @Component({
      imports: [Button],
      template: `<button uiButton class="h-12 custom">Save</button>`,
    })
    class WithClass {}
    const button = await renderButton(WithClass)
    expect(button).toHaveClass('h-12', 'custom', 'inline-flex')
    expect(button).not.toHaveClass('h-9')
  })

  it('passes Base UI inputs and listeners to the part', async () => {
    const onClick = vi.fn()
    const disabled = signal(false)
    @Component({
      imports: [Button],
      template: `<button uiButton aria-label="Save it" [disabled]="disabled()" (click)="onClick()">
        Save
      </button>`,
    })
    class Host {
      disabled = disabled
      onClick = onClick
    }
    const button = await renderButton(Host)
    expect(button).toHaveAttribute('aria-label', 'Save it')
    button.click()
    expect(onClick).toHaveBeenCalledTimes(1)

    disabled.set(true)
    await flush()
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-disabled', '')
    button.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('styles another element with nativeButton false, keeping the classes', async () => {
    @Component({
      imports: [Button],
      template: `<a uiButton [nativeButton]="false" [variant]="'link'" href="#docs">Docs</a>`,
    })
    class Link {}
    const link = await renderButton(Link)
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '#docs')
    expect(link).toHaveAttribute('role', 'button')
    expect(link).toHaveAttribute('data-slot', 'button')
    expect(classes(link)).toEqual(classesOf(cn(buttonVariants({ variant: 'link' }))))
  })

  it('keeps a data-slot written on the element', async () => {
    @Component({ imports: [Button], template: `<button uiButton data-slot="toolbar">Go</button>` })
    class Slotted {}
    const button = await renderButton(Slotted)
    expect(button).toHaveAttribute('data-slot', 'toolbar')
  })
})
