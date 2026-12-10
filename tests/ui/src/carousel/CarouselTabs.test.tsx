import { describe, expect, it, vi } from 'vitest'
import { Carousel } from '@base-ui/react/carousel'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  SINGLE,
  THREE,
  TestCarousel,
  next,
  offset,
  reasons,
  slide,
  tab,
  tabs,
  untilMeasured,
  values,
} from './fixtures'

/**
 * Carousel.TabList and Carousel.Tab: one tab per page, selection follows focus, arrows wrap,
 * Home/End, mirrored in RTL, Up/Down when vertical. Decision 5 of `docs/design/log/carousel.md`;
 * 5.3, 5.5 (Keyboard) and 5.10 of `carousel-research.md`.
 */

describe('<Carousel.TabList />', () => {
  const { render } = createRenderer()

  it('is a tablist named "Choose slide to display"', async () => {
    await render(<TestCarousel tabs="static" />)
    expect(screen.getByRole('tablist', { name: 'Choose slide to display' })).toBe(
      screen.getByTestId('tablist'),
    )
    expect(screen.getByTestId('tablist')).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('tablist')).not.toHaveAttribute('aria-orientation', 'vertical')
  })

  it('sets aria-orientation="vertical" when vertical', async () => {
    await render(<TestCarousel tabs="static" rootProps={{ orientation: 'vertical' }} />)
    expect(screen.getByTestId('tablist')).toHaveAttribute('aria-orientation', 'vertical')
  })

  it('keeps the name an aria-label gives it', async () => {
    await render(<TestCarousel tabs="static" tabListProps={{ 'aria-label': 'Slides' }} />)
    expect(screen.getByRole('tablist', { name: 'Slides' })).toBe(screen.getByTestId('tablist'))
  })

  it('renders Tabs as role="tab" buttons, the current one selected and the only Tab stop', async () => {
    await render(<TestCarousel count={3} tabs="static" />)
    expect(tabs()).toEqual([tab(0), tab(1), tab(2)])
    expect(tab(0).tagName).toBe('BUTTON')
    expect(tab(0)).toHaveAttribute('type', 'button')
    expect(tab(0)).toHaveAttribute('aria-selected', 'true')
    expect(tab(1)).toHaveAttribute('aria-selected', 'false')
    expect(tab(0)).toHaveAttribute('tabindex', '0')
    expect(tab(1)).toHaveAttribute('tabindex', '-1')
    expect(tab(2)).toHaveAttribute('tabindex', '-1')
  })

  it('keeps the name a Tab gets from its text', async () => {
    await render(
      <Carousel.Root aria-label="Featured">
        <Carousel.Viewport>
          <Carousel.Slide>One</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.TabList>
          <Carousel.Tab page={0} data-testid="tab-0">
            Spring
          </Carousel.Tab>
        </Carousel.TabList>
      </Carousel.Root>,
    )
    expect(tab(0)).toHaveAccessibleName('Spring')
  })

  describe.skipIf(isJSDOM)('layout', () => {
    it('names each tab "Slide N" and points aria-controls at its slide', async () => {
      await render(<TestCarousel count={3} tabs="static" />)
      await untilMeasured()
      expect(tab(0)).toHaveAccessibleName('Slide 1')
      expect(tab(2)).toHaveAccessibleName('Slide 3')
      expect(tab(1)).toHaveAttribute('aria-controls', slide(1).id)
    })

    it('counts pages, not slides, and names a page of several slides "Slides N to M"', async () => {
      await render(<TestCarousel count={7} layout={THREE} tabs="function" />)
      await untilMeasured()
      await waitFor(() => expect(tabs()).toHaveLength(3))
      expect(tab(0)).toHaveAccessibleName('Slides 1 to 3')
      expect(tab(1)).toHaveAccessibleName('Slides 4 to 6')
      expect(tab(2)).toHaveAccessibleName('Slide 7')
      expect(tab(1).getAttribute('aria-controls')?.split(/\s+/)).toEqual([
        slide(3).id,
        slide(4).id,
        slide(5).id,
      ])
    })

    it('selects the tab of the current page after Next', async () => {
      const { user } = await render(
        <TestCarousel
          count={7}
          layout={THREE}
          tabs="function"
          rootProps={{ scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await user.click(next())
      expect(tab(1)).toHaveAttribute('aria-selected', 'true')
      expect(tab(1)).toHaveAttribute('data-active')
      expect(tab(0)).toHaveAttribute('aria-selected', 'false')
      expect(tab(0)).not.toHaveAttribute('data-active')
    })

    it('selects and scrolls to a pressed tab with reason item-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel tabs="static" rootProps={{ onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      await user.click(tab(3))
      expect(values(onValueChange)).toEqual([3])
      expect(reasons(onValueChange)).toEqual(['item-press'])
      expect(tab(3)).toHaveAttribute('aria-selected', 'true')
      await waitFor(() => expect(offset()).toBe(3 * SINGLE.slide))
    })

    it('selects the first slide of a pressed page', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={7}
          layout={THREE}
          tabs="function"
          rootProps={{ onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await waitFor(() => expect(tabs()).toHaveLength(3))
      await user.click(tab(2))
      expect(values(onValueChange)).toEqual([6])
      await waitFor(() => expect(offset()).toBe(400))
    })

    it('arrows move focus and select, wrapping at both ends, with reason keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={3}
          tabs="static"
          rootProps={{ onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await act(async () => tab(0).focus())

      await user.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tab(1))
      expect(tab(1)).toHaveAttribute('aria-selected', 'true')
      expect(tab(1)).toHaveAttribute('tabindex', '0')
      expect(values(onValueChange)).toEqual([1])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      await waitFor(() => expect(offset()).toBe(SINGLE.slide))

      await user.keyboard('{ArrowRight}')
      await user.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tab(0))
      expect(values(onValueChange)).toEqual([1, 2, 0])

      await user.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(tab(2))
      expect(values(onValueChange)).toEqual([1, 2, 0, 2])
      await waitFor(() => expect(offset()).toBe(2 * SINGLE.slide))
    })

    it('does not wrap with loopFocus={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={3}
          tabs="static"
          tabListProps={{ loopFocus: false }}
          rootProps={{ onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await act(async () => tab(0).focus())
      await user.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(tab(0))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tab(1))
    })

    it('moves focus without selecting with activateOnFocus={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={3}
          tabs="static"
          tabListProps={{ activateOnFocus: false }}
          rootProps={{ onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await act(async () => tab(0).focus())
      await user.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(tab(1))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(values(onValueChange)).toEqual([1])
    })

    it('Home and End select the first and the last page', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel tabs="static" rootProps={{ onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      await act(async () => tab(0).focus())
      await user.keyboard('{End}')
      expect(document.activeElement).toBe(tab(4))
      await waitFor(() => expect(offset()).toBe(4 * SINGLE.slide))
      await user.keyboard('{Home}')
      expect(document.activeElement).toBe(tab(0))
      expect(values(onValueChange)).toEqual([4, 0])
      expect(reasons(onValueChange)).toEqual(['keyboard', 'keyboard'])
    })

    it('mirrors Left and Right in RTL', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <TestCarousel
              count={3}
              tabs="static"
              rootProps={{ onValueChange, scrollBehavior: 'instant' }}
            />
          </div>
        </DirectionProvider>,
      )
      await untilMeasured()
      await act(async () => tab(0).focus())
      await user.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(tab(1))
      expect(values(onValueChange)).toEqual([1])
      await waitFor(() => expect(offset()).toBe(-SINGLE.slide))
    })

    it('uses Up and Down when vertical', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={3}
          tabs="static"
          layout={{ viewport: 100, slide: 100 }}
          rootProps={{ orientation: 'vertical', onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await act(async () => tab(0).focus())
      await user.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(tab(1))
      expect(values(onValueChange)).toEqual([1])
      await waitFor(() => expect(offset(true)).toBe(100))
      await user.keyboard('{ArrowUp}')
      expect(document.activeElement).toBe(tab(0))
      expect(values(onValueChange)).toEqual([1, 0])
    })
  })
})
