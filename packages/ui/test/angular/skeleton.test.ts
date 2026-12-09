import { afterEach, describe } from 'vitest'
import { Skeleton } from '../../angular/skeleton/skeleton.ts'
import { skeletonClassName } from '../../styles/skeleton.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Skeleton', () => {
  itRendersParts([
    {
      name: 'Skeleton',
      imports: [Skeleton],
      template: `<div uiSkeleton class="mt-7"></div>`,
      slot: 'skeleton',
      tag: 'div',
      className: skeletonClassName,
    },
  ])
})
