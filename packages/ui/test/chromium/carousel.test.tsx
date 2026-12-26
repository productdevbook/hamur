import { afterEach, expect, it } from 'vitest'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselTab,
  CarouselTabList,
} from '../../react/carousel.tsx'
import { slot } from '../react/parts.tsx'
import { cleanup, render } from '../react/render.tsx'

afterEach(cleanup)

it('keeps the first and last page buttons reachable in a narrow carousel', async () => {
  const pages = Array.from({ length: 12 }, (_, i) => i)
  await render(
    <div style={{ width: 220, overflow: 'auto' }}>
      <Carousel aria-label="Photos">
        <CarouselContent>
          {pages.map((page) => (
            <CarouselItem key={page}>Photo {page + 1}</CarouselItem>
          ))}
        </CarouselContent>
        <CarouselTabList>
          {pages.map((page) => (
            <CarouselTab key={page} page={page}>
              {page + 1}
            </CarouselTab>
          ))}
        </CarouselTabList>
      </Carousel>
    </div>,
  )
  const list = slot('carousel-tab-list')!
  const bounds = list.getBoundingClientRect()
  expect(list.firstElementChild!.getBoundingClientRect().left).toBeGreaterThanOrEqual(bounds.left)
  expect(list.lastElementChild!.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right)
})
