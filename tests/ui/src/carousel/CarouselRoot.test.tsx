import { describe, expect, it, vi } from 'vitest'
import { Carousel } from '@base-ui/react/carousel'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import {
  THREE,
  TestCarousel,
  next,
  previous,
  root,
  slide,
  slides,
  tabs,
  values,
  reasons,
  viewport,
} from './fixtures'

/**
 * Carousel.Root, Viewport and Slide: roles, role descriptions, names, the Viewport's scroller and
 * live region attributes, labels, the development warnings, nested carousels and slides added or
 * removed. Decisions 6, 9, 14, 16, 18 and 19 of `docs/design/log/carousel.md`; 5.2, 5.3 and 5.10
 * of `carousel-research.md`.
 */

const wait20 = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 20)
  })

function Nested() {
  return (
    <Carousel.Root aria-label="Outer" data-testid="outer">
      <Carousel.Next data-testid="outer-next" />
      <Carousel.Viewport data-testid="outer-viewport">
        <Carousel.Slide data-testid="outer-0">
          <Carousel.Root aria-label="Inner" data-testid="inner">
            <Carousel.Next data-testid="inner-next" />
            <Carousel.Viewport data-testid="inner-viewport">
              <Carousel.Slide data-testid="inner-0">A</Carousel.Slide>
              <Carousel.Slide data-testid="inner-1">B</Carousel.Slide>
            </Carousel.Viewport>
          </Carousel.Root>
        </Carousel.Slide>
        <Carousel.Slide data-testid="outer-1">Two</Carousel.Slide>
        <Carousel.Slide data-testid="outer-2">Three</Carousel.Slide>
      </Carousel.Viewport>
    </Carousel.Root>
  )
}

describe('<Carousel.Root />', () => {
  const { render } = createRenderer()

  describe('root semantics', () => {
    it('is a region with the role description "carousel" and the name the app gives it', async () => {
      await render(<TestCarousel />)
      expect(screen.getByRole('region', { name: 'Featured' })).toBe(root())
      expect(root()).toHaveAttribute('aria-roledescription', 'carousel')
    })

    it('takes its name from aria-labelledby', async () => {
      await render(
        <div>
          <h2 id="carousel-heading">Featured products</h2>
          <TestCarousel
            rootProps={{ 'aria-label': undefined, 'aria-labelledby': 'carousel-heading' }}
          />
        </div>,
      )
      expect(screen.getByRole('region', { name: 'Featured products' })).toBe(root())
    })

    it('is a group, not a landmark, when the app passes role="group"', async () => {
      await render(<TestCarousel rootProps={{ role: 'group' }} />)
      expect(root()).toHaveAttribute('role', 'group')
      expect(screen.getByRole('group', { name: 'Featured' })).toBe(root())
      expect(screen.queryByRole('region')).toBe(null)
      expect(root()).toHaveAttribute('aria-roledescription', 'carousel')
    })

    it('warns in development when the region has no name', async () => {
      await expect(async () => {
        await render(<TestCarousel rootProps={{ 'aria-label': undefined }} />)
        await wait20()
      }).toWarnDev('Carousel')
    })

    it('does not warn when the region is named', async () => {
      await expect(async () => {
        await render(<TestCarousel />)
        await wait20()
      }).not.toWarnDev()
    })

    it('sets data-orientation on the Root, the Viewport and the slides', async () => {
      await render(<TestCarousel />)
      expect(root()).toHaveAttribute('data-orientation', 'horizontal')
      expect(viewport()).toHaveAttribute('data-orientation', 'horizontal')
      expect(slide(0)).toHaveAttribute('data-orientation', 'horizontal')
    })

    it('sets data-orientation="vertical" with orientation="vertical"', async () => {
      await render(<TestCarousel rootProps={{ orientation: 'vertical' }} />)
      expect(root()).toHaveAttribute('data-orientation', 'vertical')
      expect(viewport()).toHaveAttribute('data-orientation', 'vertical')
      expect(slide(0)).toHaveAttribute('data-orientation', 'vertical')
    })
  })

  describe('slide semantics', () => {
    it('makes each slide a group with the role description "slide" named "N of M"', async () => {
      await render(<TestCarousel count={3} />)
      expect(screen.getAllByRole('group').filter((element) => slides().includes(element))).toEqual(
        slides(),
      )
      expect(slides().map((element) => element.getAttribute('aria-roledescription'))).toEqual([
        'slide',
        'slide',
        'slide',
      ])
      expect(screen.getByRole('group', { name: '1 of 3' })).toBe(slide(0))
      expect(screen.getByRole('group', { name: '2 of 3' })).toBe(slide(1))
      expect(screen.getByRole('group', { name: '3 of 3' })).toBe(slide(2))
    })

    it('takes the index from DOM order and sets data-index', async () => {
      await render(<TestCarousel count={3} />)
      expect(slides().map((element) => element.getAttribute('data-index'))).toEqual(['0', '1', '2'])
    })

    it('keeps the name a slide gets from aria-labelledby', async () => {
      await render(
        <Carousel.Root aria-label="Featured">
          <Carousel.Viewport>
            <Carousel.Slide data-testid="slide-0" aria-labelledby="first-title">
              <h3 id="first-title">Spring sale</h3>
            </Carousel.Slide>
            <Carousel.Slide data-testid="slide-1">Two</Carousel.Slide>
          </Carousel.Viewport>
        </Carousel.Root>,
      )
      expect(slide(0)).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('group', { name: 'Spring sale' })).toBe(slide(0))
      expect(screen.getByRole('group', { name: '2 of 2' })).toBe(slide(1))
    })

    it('keeps the aria-label the app gives a slide', async () => {
      await render(<TestCarousel count={2} slideProps={{ 0: { 'aria-label': 'Cover' } }} />)
      expect(screen.getByRole('group', { name: 'Cover' })).toBe(slide(0))
    })

    it('makes each slide a tabpanel without a role description when a TabList is rendered', async () => {
      await render(<TestCarousel count={3} tabs="static" />)
      expect(screen.getAllByRole('tabpanel')).toEqual(slides())
      slides().forEach((element) => {
        expect(element).not.toHaveAttribute('aria-roledescription')
      })
      expect(screen.getByRole('tabpanel', { name: '2 of 3' })).toBe(slide(1))
    })

    it('marks the slide that is the value with data-active', async () => {
      await render(<TestCarousel count={3} rootProps={{ defaultValue: 2 }} />)
      expect(slide(0)).not.toHaveAttribute('data-active')
      expect(slide(2)).toHaveAttribute('data-active')
    })

    it('gives every slide an id', async () => {
      await render(<TestCarousel count={3} />)
      const ids = slides().map((element) => element.id)
      expect(ids.every(Boolean)).toBe(true)
      expect(new Set(ids).size).toBe(3)
    })
  })

  describe('viewport', () => {
    it('is the scroll container: overflow and scroll snap on the x axis', async () => {
      await render(<TestCarousel />)
      expect(viewport().style.overflowX).toBe('auto')
      expect(viewport().style.scrollSnapType).toBe('x mandatory')
      expect(viewport().style.overscrollBehaviorX).toBe('contain')
    })

    it('scrolls on the y axis when vertical', async () => {
      await render(<TestCarousel rootProps={{ orientation: 'vertical' }} />)
      expect(viewport().style.overflowY).toBe('auto')
      expect(viewport().style.scrollSnapType).toBe('y mandatory')
    })

    it('uses proximity snapping with snapType="proximity"', async () => {
      await render(<TestCarousel rootProps={{ snapType: 'proximity' }} />)
      // CSSOM serializes `x proximity` as `x`: proximity is the strictness's initial value.
      expect(viewport().style.scrollSnapType).toBe('x')
    })

    it('has an id that Previous and Next control', async () => {
      await render(<TestCarousel />)
      expect(viewport().id).not.toBe('')
      expect(previous()).toHaveAttribute('aria-controls', viewport().id)
      expect(next()).toHaveAttribute('aria-controls', viewport().id)
    })

    it('is a polite, non-atomic live region without autoplay', async () => {
      await render(<TestCarousel />)
      expect(viewport()).toHaveAttribute('aria-live', 'polite')
      expect(viewport()).toHaveAttribute('aria-atomic', 'false')
      expect(viewport()).not.toHaveAttribute('aria-busy', 'true')
    })
  })

  describe('snap alignment', () => {
    it('snaps every slide at its start by default', async () => {
      await render(<TestCarousel count={3} />)
      expect(slides().map((element) => element.style.scrollSnapAlign)).toEqual([
        'start',
        'start',
        'start',
      ])
    })

    it('snaps at the alignment of align', async () => {
      await render(<TestCarousel count={3} rootProps={{ align: 'center' }} />)
      expect(slides().map((element) => element.style.scrollSnapAlign)).toEqual([
        'center',
        'center',
        'center',
      ])
    })

    it('snaps only every Nth slide with a number slidesPerMove', async () => {
      await render(<TestCarousel count={5} rootProps={{ slidesPerMove: 2 }} />)
      expect(slides().map((element) => element.style.scrollSnapAlign)).toEqual([
        'start',
        '',
        'start',
        '',
        'start',
      ])
    })
  })

  describe('prop: labels', () => {
    it('replaces the English texts it names and keeps the others', async () => {
      await render(
        <TestCarousel
          count={2}
          rootProps={{
            labels: {
              root: 'Karussell',
              slide: 'Folie',
              slideName: '{index} von {count}',
              previous: 'Vorherige Folie',
            },
          }}
        />,
      )
      expect(root()).toHaveAttribute('aria-roledescription', 'Karussell')
      expect(slide(0)).toHaveAttribute('aria-roledescription', 'Folie')
      expect(screen.getByRole('group', { name: '1 von 2' })).toBe(slide(0))
      expect(previous()).toHaveAccessibleName('Vorherige Folie')
      expect(next()).toHaveAccessibleName('Next slide')
    })
  })

  describe('nested carousels', () => {
    it('scopes each carousel to its own parts', async () => {
      await render(<Nested />)
      const outerViewport = screen.getByTestId('outer-viewport')
      const innerViewport = screen.getByTestId('inner-viewport')
      expect(outerViewport.id).not.toBe(innerViewport.id)
      expect(screen.getByTestId('outer-next')).toHaveAttribute('aria-controls', outerViewport.id)
      expect(screen.getByTestId('inner-next')).toHaveAttribute('aria-controls', innerViewport.id)
      expect(screen.getByTestId('outer-0')).toHaveAccessibleName('1 of 3')
      expect(screen.getByTestId('inner-0')).toHaveAccessibleName('1 of 2')
      expect(screen.getByTestId('inner-1')).toHaveAccessibleName('2 of 2')
    })
  })

  describe('slides added or removed', () => {
    it('renames the slides and clamps a removed current slide with reason missing', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <TestCarousel count={5} rootProps={{ defaultValue: 4, onValueChange }} />,
      )
      expect(slide(4)).toHaveAttribute('data-active')
      expect(screen.getByRole('group', { name: '5 of 5' })).toBe(slide(4))
      await setProps({ count: 3 })
      expect(onValueChange).toHaveBeenCalled()
      expect(onValueChange.mock.calls[0][0]).toBe(2)
      expect(onValueChange.mock.calls[0][1].reason).toBe('missing')
      expect(slide(2)).toHaveAttribute('data-active')
      expect(screen.getByRole('group', { name: '3 of 3' })).toBe(slide(2))
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    it('recomputes the pages when slides are added or removed', async () => {
      const { setProps } = await render(<TestCarousel count={7} layout={THREE} tabs="function" />)
      await waitFor(() => expect(tabs()).toHaveLength(3))
      await setProps({ count: 3 })
      await waitFor(() => expect(tabs()).toHaveLength(1))
      expect(next()).toHaveAttribute('aria-disabled', 'true')
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
    })

    it('marks the slides in view with data-in-view', async () => {
      await render(<TestCarousel count={3} />)
      await waitFor(() => expect(slide(0)).toHaveAttribute('data-in-view'))
      expect(slide(1)).not.toHaveAttribute('data-in-view')
      expect(slide(2)).not.toHaveAttribute('data-in-view')
    })

    it('keeps the controls and the value of nested carousels apart', async () => {
      const onOuter = vi.fn()
      const onInner = vi.fn()
      const { user } = await render(
        <Carousel.Root aria-label="Outer" onValueChange={onOuter} scrollBehavior="instant">
          <Carousel.Next data-testid="outer-next" />
          <Carousel.Viewport style={{ display: 'flex', width: '200px' }}>
            <Carousel.Slide style={{ flex: '0 0 200px' }}>
              <Carousel.Root aria-label="Inner" onValueChange={onInner} scrollBehavior="instant">
                <Carousel.Next data-testid="inner-next" />
                <Carousel.Viewport
                  data-testid="inner-viewport"
                  style={{ display: 'flex', width: '200px' }}
                >
                  <Carousel.Slide style={{ flex: '0 0 200px' }}>A</Carousel.Slide>
                  <Carousel.Slide style={{ flex: '0 0 200px' }}>B</Carousel.Slide>
                </Carousel.Viewport>
              </Carousel.Root>
            </Carousel.Slide>
            <Carousel.Slide style={{ flex: '0 0 200px' }}>Two</Carousel.Slide>
          </Carousel.Viewport>
        </Carousel.Root>,
      )
      const innerNext = screen.getByTestId('inner-next')
      await waitFor(() => expect(innerNext).not.toHaveAttribute('aria-disabled', 'true'))
      await user.click(innerNext)
      expect(values(onInner)).toEqual([1])
      expect(reasons(onInner)).toEqual(['next-press'])
      expect(onOuter).not.toHaveBeenCalled()
      await waitFor(() => expect(screen.getByTestId('inner-viewport').scrollLeft).toBe(200))
      await user.click(screen.getByTestId('outer-next'))
      expect(values(onOuter)).toEqual([1])
      expect(values(onInner)).toEqual([1])
    })
  })
})
