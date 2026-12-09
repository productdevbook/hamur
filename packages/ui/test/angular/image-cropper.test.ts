// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
} from '../../angular/image-cropper/image-cropper.ts'
import * as styles from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'
import { IMAGE_SRC, stubImageCropperLayout } from '../image-cropper-layout.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

let restore: () => void
beforeEach(() => {
  restore = stubImageCropperLayout()
})
afterEach(() => {
  unmountAll()
  restore()
})

const positions = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const

const imports = [
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
]

@Component({
  selector: 'image-cropper-example',
  imports,
  template: `
    <div uiImageCropper class="mt-7">
      <div uiImageCropperViewport class="h-72">
        <img uiImageCropperImage [src]="src" alt="Photo" />
        <div uiImageCropperArea>
          <div uiImageCropperGrid></div>
          @for (position of positions; track position) {
            <div uiImageCropperHandle [position]="position"></div>
          }
        </div>
      </div>
      <div uiImageCropperStatus></div>
    </div>
  `,
})
class Example {
  protected readonly src = IMAGE_SRC
  protected readonly positions = positions
}

@Component({
  selector: 'image-cropper-circle',
  imports,
  template: `
    <div uiImageCropper class="mt-7" shape="circle">
      <div uiImageCropperViewport class="h-72">
        <img uiImageCropperImage [src]="src" alt="Photo" />
        <div uiImageCropperArea>
          <div uiImageCropperGrid></div>
          @for (position of positions; track position) {
            <div uiImageCropperHandle [position]="position"></div>
          }
        </div>
      </div>
      <div uiImageCropperStatus></div>
    </div>
  `,
})
class Circle {
  protected readonly src = IMAGE_SRC
  protected readonly positions = positions
}

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

async function example(component: Type<unknown> = Example) {
  await render(component)
  await settle()
  await settle()
}

describe('ImageCropper', () => {
  it('renders the Root as a column, the Viewport as bg-muted with padding for the Handles and the Image without selection', async () => {
    await example()
    expect(classes(slot('image-cropper')!)).toEqual(
      classesOf(cn(styles.imageCropperClassName, 'mt-7')),
    )
    const viewport = slot('image-cropper-viewport')!
    expect(classes(viewport)).toEqual(classesOf(cn(styles.imageCropperViewportClassName, 'h-72')))
    expect(viewport.classList).toContain('bg-muted')
    expect(viewport.classList).toContain('p-3')
    const image = slot('image-cropper-image')!
    expect(image.tagName).toBe('IMG')
    expect(classes(image)).toEqual(classesOf(styles.imageCropperImageClassName))
    expect(image.getAttribute('alt')).toBe('Photo')
    const status = slot('image-cropper-status')!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.hasAttribute('class')).toBe(false)
  })

  it('renders the Area with a light and a dark stroke, the shade as a box-shadow spread and a 2 px focus outline', async () => {
    await example()
    const area = slot('image-cropper-area')!
    expect(classes(area)).toEqual(classesOf(styles.imageCropperAreaClassName))
    expect(area.getAttribute('role')).toBe('slider')
    expect(area.classList).toContain('border-white')
    expect(area.classList).toContain(
      'shadow-[0_0_0_1px_rgb(0_0_0/0.6),0_0_0_9999px_rgb(0_0_0/0.5)]',
    )
    expect(area.classList).toContain('focus-visible:outline-2')
    expect(area.classList).not.toContain('focus-visible:ring-3')
    expect(area.classList).toContain('data-[shape=circle]:rounded-full')
    expect(area.getAttribute('data-shape')).toBe('rectangle')
  })

  it('marks a circle Area with data-shape', async () => {
    await example(Circle)
    expect(slot('image-cropper-area')!.getAttribute('data-shape')).toBe('circle')
  })

  it('renders eight Handles 10 px wide with a 24 px hit area from a before pseudo-element', async () => {
    await example()
    const handles = [...document.querySelectorAll('[data-slot="image-cropper-handle"]')]
    expect(handles.map((handle) => handle.getAttribute('data-position'))).toEqual([...positions])
    for (const handle of handles) {
      expect(classes(handle)).toEqual(classesOf(styles.imageCropperHandleClassName))
      expect(handle.classList).toContain('size-2.5')
      expect(handle.classList).toContain('before:size-6')
    }
  })

  it('renders the Grid hidden until the crop is dragged or resized', async () => {
    await example()
    const grid = slot('image-cropper-grid')!
    expect(classes(grid)).toEqual(classesOf(styles.imageCropperGridClassName))
    expect(grid.getAttribute('aria-hidden')).toBe('true')
    expect(grid.classList).toContain('opacity-0')
    expect(grid.classList).toContain('data-dragging:opacity-100')
    expect(grid.classList).toContain('data-resizing:opacity-100')
    expect(grid.hasAttribute('data-dragging')).toBe(false)
  })
})
