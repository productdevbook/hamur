import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
} from '../../react/image-cropper.tsx'
import * as styles from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'
import { IMAGE_SRC, stubImageCropperLayout } from '../image-cropper-layout.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

let restore: () => void
beforeEach(() => {
  restore = stubImageCropperLayout()
})
afterEach(async () => {
  await cleanup()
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

function Example({ shape }: { shape?: 'rectangle' | 'circle' }) {
  return (
    <ImageCropper className="mt-7" shape={shape}>
      <ImageCropperViewport className="h-72">
        <ImageCropperImage src={IMAGE_SRC} alt="Photo" />
        <ImageCropperArea>
          <ImageCropperGrid />
          {positions.map((position) => (
            <ImageCropperHandle key={position} position={position} />
          ))}
        </ImageCropperArea>
      </ImageCropperViewport>
      <ImageCropperStatus />
    </ImageCropper>
  )
}

async function ready() {
  await render(<Example />)
  await interact(() => {})
  await interact(() => {})
}

describe('ImageCropper', () => {
  it('renders the Root as a column, the Viewport as bg-muted with padding for the Handles and the Image without selection', async () => {
    await ready()
    expect(slot('image-cropper')!.getAttribute('class')).toBe(
      cn(styles.imageCropperClassName, 'mt-7'),
    )
    const viewport = slot('image-cropper-viewport')!
    expect(viewport.getAttribute('class')).toBe(cn(styles.imageCropperViewportClassName, 'h-72'))
    expect(viewport.classList).toContain('bg-muted')
    expect(viewport.classList).toContain('p-3')
    const image = slot('image-cropper-image')!
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('class')).toBe(styles.imageCropperImageClassName)
    expect(image.getAttribute('alt')).toBe('Photo')
    const status = slot('image-cropper-status')!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.hasAttribute('class')).toBe(false)
  })

  it('renders the Area with a light and a dark stroke, the shade as a box-shadow spread and a 2 px focus outline', async () => {
    await ready()
    const area = slot('image-cropper-area')!
    expect(area.getAttribute('class')).toBe(styles.imageCropperAreaClassName)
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

  it('rounds a circle Area through data-shape', async () => {
    await render(<Example shape="circle" />)
    await interact(() => {})
    await interact(() => {})
    expect(slot('image-cropper-area')!.getAttribute('data-shape')).toBe('circle')
  })

  it('renders eight Handles 10 px wide with a 24 px hit area from a before pseudo-element', async () => {
    await ready()
    const handles = [...document.querySelectorAll('[data-slot="image-cropper-handle"]')]
    expect(handles.map((handle) => handle.getAttribute('data-position'))).toEqual([...positions])
    for (const handle of handles) {
      expect(handle.getAttribute('class')).toBe(styles.imageCropperHandleClassName)
      expect(handle.classList).toContain('size-2.5')
      expect(handle.classList).toContain('before:size-6')
    }
  })

  it('renders the Grid hidden until the crop is dragged or resized', async () => {
    await ready()
    const grid = slot('image-cropper-grid')!
    expect(grid.getAttribute('class')).toBe(styles.imageCropperGridClassName)
    expect(grid.getAttribute('aria-hidden')).toBe('true')
    expect(grid.classList).toContain('opacity-0')
    expect(grid.classList).toContain('data-dragging:opacity-100')
    expect(grid.classList).toContain('data-resizing:opacity-100')
    expect(grid.hasAttribute('data-dragging')).toBe(false)
  })
})
