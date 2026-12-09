import { afterEach, describe, expect, it } from 'vitest'
import { Toggle, toggleVariants } from '../../angular/toggle/toggle.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const variantMarkers = { default: 'bg-transparent', outline: 'border-input' } as const
const sizeMarkers = { default: 'h-9', sm: 'h-8', lg: 'h-10' } as const

async function renderToggle(attributes = '') {
  await renderTemplate([Toggle], `<button uiToggle aria-label="Bold" ${attributes}></button>`)
  return slot('toggle')!
}

describe('Toggle', () => {
  it('uses the default variant and size, with class merged last', async () => {
    const toggle = await renderToggle(`[class]="'h-12'"`)
    expect(toggle.tagName).toBe('BUTTON')
    expect(classes(toggle)).toEqual(classesOf(cn(toggleVariants(), 'h-12')))
    expect(toggle.classList).not.toContain('h-9')
  })

  it.each(
    Object.entries(variantMarkers).map(([variant, marker]) => ({
      variant: variant as keyof typeof variantMarkers,
      marker,
    })),
  )('variant="$variant" adds $marker', async ({ variant, marker }) => {
    const toggle = await renderToggle(`[variant]="'${variant}'"`)
    expect(classes(toggle)).toEqual(classesOf(cn(toggleVariants({ variant }))))
    expect(toggle.classList).toContain(marker)
  })

  it.each(
    Object.entries(sizeMarkers).map(([size, marker]) => ({
      size: size as keyof typeof sizeMarkers,
      marker,
    })),
  )('size="$size" adds $marker', async ({ size, marker }) => {
    const toggle = await renderToggle(`[size]="'${size}'"`)
    expect(classes(toggle)).toEqual(classesOf(cn(toggleVariants({ size }))))
    expect(toggle.classList).toContain(marker)
    for (const other of Object.values(sizeMarkers).filter((m) => m !== marker)) {
      expect(toggle.classList).not.toContain(other)
    }
  })

  it('sets aria-pressed and data-pressed on the Base UI toggle when clicked', async () => {
    const toggle = await renderToggle()
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(toggle.hasAttribute('data-pressed')).toBe(false)
    toggle.click()
    await flush()
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(toggle.hasAttribute('data-pressed')).toBe(true)
  })
})
