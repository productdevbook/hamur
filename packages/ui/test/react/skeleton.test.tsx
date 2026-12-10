import { afterEach, describe } from 'vitest'
import { Skeleton } from '../../react/skeleton.tsx'
import { skeletonClassName } from '../../styles/skeleton.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('Skeleton', () => {
  itRendersParts([
    {
      name: 'Skeleton',
      Component: Skeleton,
      slot: 'skeleton',
      tag: 'div',
      className: skeletonClassName,
    },
  ])
})
