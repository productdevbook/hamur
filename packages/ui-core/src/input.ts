import { REASONS } from './events'
import { defineOptions, definePrimitive, fieldControl, opt } from './primitive'
import type { ResolvedOptions } from './primitive'
import type { PartTree } from './primitive'

/** What `value` and `defaultValue` take: a native input's `value`. */
export type InputValue = string | number | readonly string[]

const inputOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the input element.' }),
  value: /* @__PURE__ */ opt.value<InputValue, typeof REASONS.none>({
    controlled: true,
    reasons: [REASONS.none],
    doc: 'The value of the input. Use when controlled.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
})

type InputFlags = ResolvedOptions<typeof inputOptions> & { readonly defaultValue?: InputValue }

const text = (value: InputValue | undefined) => (value == null ? undefined : String(value))

/**
 * Input as a primitive (01 · The primitive): a native `<input>` that is its Field's control. Its
 * value stays the element's own while uncontrolled; the `value` attribute is the controlled value,
 * else the default. The Field side is the `fieldControl` capability with `nativeValue`.
 */
export const inputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'input',
  options: inputOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      nativeValue: 'value',
      ariaLabelWins: false,
      value: (_: unknown, options: InputFlags) => text(options.value),
    }),
  ],
  slots: (slot) => ({
    root: slot({
      attrs: {
        value: (_, options: InputFlags) => text(options.value ?? options.defaultValue),
        name: (state, options) => state.field.name ?? options.name,
        disabled: (state, options) => (options.disabled || state.field.disabled ? '' : undefined),
        'data-disabled': (state, options) =>
          options.disabled || state.field.disabled ? '' : undefined,
      },
      state: (state, options) => ({ disabled: options.disabled || state.field.disabled }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const inputTags = { root: 'input' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const inputDocs = {
  component: 'Input',
  source: 'packages/ui-core/src/input.ts',
  parts: {
    Input: {
      slot: 'root',
      export: 'Input',
      description:
        'A native input element that automatically works with [Field](https://base-ui.com/react/components/field).\nRenders an `<input>` element.',
      options: true,
      attributes: {
        'data-disabled': 'Present when the input is disabled.',
        'data-valid': 'Present when the input is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the input is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the input has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the input's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the input is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the input is focused (when wrapped in Field.Root).',
      },
      accepted: ['id', 'disabled', 'name', 'autoFocus'],
      props: {
        defaultValue: {
          type: 'string | number | readonly string[]',
          description: 'The default value of the input. Use when uncontrolled.',
        },
        value: {
          type: 'string | number | readonly string[]',
        },
        onValueChange: {
          type: '((value: string, eventDetails: { reason: "none"; event: Event; cancel: () => void; allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined; }) => void)',
          description: 'Callback fired when the `value` changes. Use when controlled.',
        },
      },
      omit: ['id', 'disabled', 'name'],
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const inputSamples = {
  value: ['', 'Rome'],
  defaultValue: [undefined, 'Rome'],
}

export const inputTree: PartTree = {
  component: 'Input',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['City'] },
      { part: 'Input', keep: true, options: true },
      { part: 'Field.Description', children: ['Where you live'] },
    ],
  },
}
