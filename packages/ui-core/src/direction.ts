import { defineOptions, definePrimitive, opt } from './primitive'
import type { PartTree } from './primitive'

export type TextDirection = 'ltr' | 'rtl'

/** The reading direction when no provider sets one. */
export const DEFAULT_DIRECTION: TextDirection = 'ltr'

/**
 * The direction components read: the provider's, or `ltr` without a provider or when it sets none.
 * Every adapter's `useDirection` resolves through this, so the fallback is defined once.
 */
export function resolveDirection(direction: TextDirection | null | undefined): TextDirection {
  return direction ?? DEFAULT_DIRECTION
}

/**
 * DirectionProvider as a primitive (01 · The primitive): one option and no slot. It renders no
 * element; the parts below it read `options.direction` from the nearest instance, and the
 * descriptor's default when there is none.
 */
export const directionProviderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'direction-provider',
  options: /* @__PURE__ */ defineOptions({
    direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'], {
      default: 'ltr',
      doc: 'The reading direction of the text',
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`): none. */
export const directionProviderTags = {} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const directionProviderDocs = {
  component: 'DirectionProvider',
  source: 'packages/ui-core/src/direction.ts',
  parts: {
    DirectionProvider: {
      export: 'DirectionProvider',
      description: 'Enables RTL behavior for Base UI components.',
      options: true,
      bare: true,
      attributes: {},
      props: {
        direction: {
          type: 'TextDirection',
        },
        children: {
          type: 'React.ReactNode',
          default: null,
          required: false,
          description: '',
        },
      },
    },
  },
  others: [
    {
      name: 'useDirection',
      description: '',
    },
  ],
}

/**
 * The parts the server HTML renders, in their nesting (BN-626): the provider element is none, so
 * the markup is a reader of the direction below it (`DirectionProbe`, which the neutral test layer
 * supplies), and `nested` puts the provider inside one that sets `rtl`.
 */
export const directionProviderTree: PartTree = {
  component: 'DirectionProvider',
  root: {
    part: 'DirectionProvider',
    when: 'nested',
    props: { direction: 'rtl' },
    children: [
      {
        part: 'DirectionProvider',
        keep: true,
        options: true,
        children: [{ part: 'DirectionProbe' }],
      },
    ],
  },
}
