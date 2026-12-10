import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Carousel } from '../src/carousel'
import { flush, render, screen } from './helpers'

describe('Carousel smoke', () => {
  it('names the parts, renders a tab per page from the template and moves with Next and a tab', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [Carousel],
      template: `<div
        hamurCarouselRoot
        aria-label="Featured"
        [defaultValue]="1"
        scrollBehavior="instant"
        (valueChange)="onValueChange($event)"
      >
        <button hamurCarouselPrevious></button>
        <button hamurCarouselNext>Forward</button>
        <button hamurCarouselAutoplayControl data-testid="autoplay"></button>
        <div hamurCarouselViewport style="display: flex; width: 100px; height: 100px">
          <div hamurCarouselSlide style="flex: 0 0 100px">One</div>
          <div hamurCarouselSlide style="flex: 0 0 100px" aria-label="Cover">Two</div>
          <div hamurCarouselSlide style="flex: 0 0 100px">Three</div>
        </div>
        <div hamurCarouselTabList #tabList="hamurCarouselTabList">
          @for (page of tabList.pages(); track page.index) {
            <button hamurCarouselTab [page]="page.index"></button>
          }
        </div>
        <span hamurCarouselValue data-testid="value"></span>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    const { user } = await render(Host)
    await flush()

    const root = screen.getByRole('region', { name: 'Featured' })
    expect(root).toHaveAttribute('aria-roledescription', 'carousel')
    expect(screen.queryByTestId('autoplay')).toBe(null)
    const viewport = screen.getByText('One').parentElement!
    const panels = screen.getAllByRole('tabpanel')
    expect(panels.map((panel) => panel.getAttribute('aria-label'))).toEqual([
      '1 of 3',
      'Cover',
      '3 of 3',
    ])
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'Slide 1',
      'Slide 2',
      'Slide 3',
    ])
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[1]).toHaveAttribute('aria-controls', panels[1].id)
    expect(screen.getByRole('button', { name: 'Previous slide' })).toHaveAttribute(
      'aria-controls',
      viewport.id,
    )
    expect(screen.getByRole('button', { name: 'Forward' })).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('value').textContent).toBe('2 of 3')

    await user.click(screen.getByRole('button', { name: 'Forward' }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBe(2)
    expect(onValueChange.mock.calls[0][0].details.reason).toBe('next-press')
    expect(panels[2]).toHaveAttribute('data-active')
    expect(screen.getByTestId('value').textContent).toBe('3 of 3')
    expect(screen.getByRole('button', { name: 'Forward' })).toHaveAttribute('aria-disabled', 'true')

    await user.click(tabs[0])
    await flush()
    expect(onValueChange.mock.calls[1][0].value).toBe(0)
    expect(onValueChange.mock.calls[1][0].details.reason).toBe('item-press')
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[0]).toHaveAttribute('tabindex', '0')
  })

  it('renders the AutoplayControl with autoplay and stops the rotation when pressed', async () => {
    const onPlayingChange = vi.fn()
    @Component({
      imports: [Carousel],
      template: `<div
        hamurCarouselRoot
        aria-label="Featured"
        [autoplay]="true"
        (playingChange)="onPlayingChange($event)"
      >
        <button hamurCarouselAutoplayControl></button>
        <div hamurCarouselViewport>
          <div hamurCarouselSlide>One</div>
          <div hamurCarouselSlide>Two</div>
        </div>
      </div>`,
    })
    class Host {
      onPlayingChange = onPlayingChange
    }
    const { user } = await render(Host)
    await flush()
    const root = screen.getByRole('region', { name: 'Featured' })
    expect(root).toHaveAttribute('data-playing')
    await user.click(screen.getByRole('button', { name: 'Stop automatic slide show' }))
    await flush()
    expect(onPlayingChange.mock.calls[0][0].playing).toBe(false)
    expect(onPlayingChange.mock.calls[0][0].details.reason).toBe('autoplay-press')
    expect(root).not.toHaveAttribute('data-playing')
    expect(screen.getByRole('button', { name: 'Start automatic slide show' })).not.toBe(null)
  })
})
