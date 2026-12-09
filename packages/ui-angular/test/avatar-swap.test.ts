import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { AvatarFallback, AvatarImage, AvatarRoot } from '../src/avatar'
import { flush, render, screen } from './helpers'

function MockImage() {
  const image: any = { complete: false, naturalWidth: 0, onload: null, onerror: null }
  let src = ''
  Object.defineProperty(image, 'src', {
    get: () => src,
    set(value: string) {
      src = value
      setTimeout(() => {
        image.complete = true
        if (value.includes('broken')) image.onerror?.()
        else {
          image.naturalWidth = 10
          image.onload?.()
        }
      })
    },
  })
  return image
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('Avatar swap', () => {
  it('the rendered src follows every swap, including after no image', async () => {
    const Original = window.Image
    window.Image = MockImage as unknown as typeof window.Image
    const src = signal<string | undefined>('ok.png')
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage [src]="src()" data-testid="img" />
        <span hamurAvatarFallback>SW</span>
      </span>`,
    })
    class Host {
      src = src
    }
    try {
      await render(Host)
      await wait()
      await flush()
      const log: unknown[] = []
      for (const next of [
        'other.png',
        'ok.png',
        'broken.png',
        'ok.png',
        'other.png',
        undefined,
        'ok.png',
      ]) {
        src.set(next)
        await flush()
        await wait()
        await flush()
        log.push([next, screen.queryByTestId('img')?.getAttribute('src') ?? null])
      }
      expect(log).toEqual([
        ['other.png', 'other.png'],
        ['ok.png', 'ok.png'],
        ['broken.png', null],
        ['ok.png', 'ok.png'],
        ['other.png', 'other.png'],
        [undefined, null],
        ['ok.png', 'ok.png'],
      ])
    } finally {
      window.Image = Original
    }
  })
})
