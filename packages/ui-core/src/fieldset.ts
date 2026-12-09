import { defineOptions, definePrimitive, opt, ref } from './primitive'
import type { Context, StateView } from './primitive'
import type { PartTree } from './primitive'

const fieldsetOptions = /* @__PURE__ */ defineOptions({
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  /** The enclosing Fieldset's `disabled`, which the renderer reads from its context. */
  parentDisabled: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
})

export interface FieldsetStateInit {
  /** The id of the bound Legend, which names the fieldset. */
  legendId: string | undefined
}

type LegendIdUpdate = string | undefined | ((current: string | undefined) => string | undefined)

/** What each renderer's Fieldset context carries, today's shape. */
export interface FieldsetContextValue {
  readonly legendId: string | undefined
  setLegendId(update: LegendIdUpdate): void
  readonly disabled: boolean
}

export interface FieldsetApi {
  /** Writes the legend's id, a value or an update of the current one. */
  setLegendId(update: LegendIdUpdate): void
  /** The Fieldset context of these state and options: the same object while they are equal. */
  context(state: unknown, options: unknown): FieldsetContextValue
}

type View = StateView<FieldsetStateInit>
/** Whether a Fieldset's controls are disabled: by its own `disabled` or an enclosing one's. */
export const isFieldsetDisabled = (options: { disabled: boolean; parentDisabled: boolean }) =>
  options.parentDisabled || options.disabled
const on = (value: boolean) => (value ? '' : undefined)

/**
 * Fieldset as a primitive (01 · The primitive): the root `<fieldset>` named by its Legend once
 * the Legend is bound (never on the server), and disabled with an enclosing Fieldset.
 */
export const fieldsetPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'fieldset',
  options: fieldsetOptions,
  state: (): FieldsetStateInit => ({ legendId: undefined }),
  api: (context: Context<typeof fieldsetOptions, FieldsetStateInit>): FieldsetApi => {
    let last: FieldsetContextValue | undefined
    const setLegendId = (update: LegendIdUpdate) => {
      const current = context.state.legendId
      context.set('legendId', typeof update === 'function' ? update(current) : update)
    }
    return {
      setLegendId,
      context(state, options) {
        const { legendId } = state as FieldsetStateInit
        const disabled = isFieldsetDisabled(options as typeof context.options)
        if (!last || last.legendId !== legendId || last.disabled !== disabled) {
          last = { legendId, setLegendId, disabled }
        }
        return last
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-disabled': (_, options) => on(isFieldsetDisabled(options)),
        'aria-labelledby': ref('legend', undefined, (state: View) => state.legendId !== undefined),
        disabled: (_, options) => on(isFieldsetDisabled(options)),
      },
      state: (_, options) => ({ disabled: isFieldsetDisabled(options) }),
    }),
    legend: slot({
      attrs: { 'data-disabled': (_, options) => on(isFieldsetDisabled(options)) },
      bind: (el, { api, watchProps }) => {
        let id = el.id
        api.setLegendId(id)
        const stop = watchProps?.(() => {
          if (el.id === id) return
          const previous = id
          id = el.id
          api.setLegendId((current) => (current === previous ? id : current))
        })
        return () => {
          stop?.()
          api.setLegendId((current) => (current === id ? undefined : current))
        }
      },
      state: (_, options) => ({ disabled: isFieldsetDisabled(options) }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const fieldsetTags = { root: 'fieldset', legend: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const fieldsetDocs = {
  component: 'Fieldset',
  source: 'packages/ui-core/src/fieldset.ts',
  parts: {
    Legend: {
      slot: 'legend',
      export: 'FieldsetLegend',
      description:
        'An accessible label that is automatically associated with the fieldset.\nRenders a `<div>` element.',
      attributes: {
        'data-disabled': 'Present when the fieldset is disabled.',
      },
      accepted: ['id'],
    },
    Root: {
      slot: 'root',
      export: 'FieldsetRoot',
      description: 'Groups a shared legend with related controls.\nRenders a `<fieldset>` element.',
      options: true,
      attributes: {},
      internal: ['data-disabled'],
      accepted: ['disabled'],
      omit: ['disabled'],
    },
  },
}

export const fieldsetTree: PartTree = {
  component: 'Fieldset',
  root: {
    part: 'Root',
    props: { disabled: true },
    when: 'parentDisabled',
    children: [
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [
          { part: 'Legend', when: 'legend', children: ['Billing'] },
          {
            part: 'Field.Root',
            when: 'field',
            children: [{ part: 'Field.Label', children: ['Street'] }, { part: 'Field.Control' }],
          },
        ],
      },
    ],
  },
}
