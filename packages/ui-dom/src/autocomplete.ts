import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  getAutocompleteBehavior,
  resolveAutocompleteFilter,
  resolveAutocompleteInputValue,
  resolveAutocompleteQuery,
  resolveInlineCompletion,
} from '@hamur/ui-core'
import type { AutocompleteMode } from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import {
  comboboxApi,
  comboboxSharedOptions,
  comboboxSlots,
  comboboxState,
  comboboxUses,
} from './combobox-primitive'
import type { ComboboxKind, ComboboxView } from './combobox-primitive'
import { getFilter } from './filter'
import { popupPrimitiveAsleep } from './popups/popupSlots'

type Flags = Record<string, any>
const autocompleteOptions = /* @__PURE__ */ defineOptions({
  ...comboboxSharedOptions,
  value: /* @__PURE__ */ opt.value<string | number | readonly string[], string, {}, string>({
    controlled: true,
    doc: 'The input value of the autocomplete. Use when controlled.',
  }),
  mode: /* @__PURE__ */ opt.enum(['list', 'both', 'inline', 'none'], {
    default: 'list',
  }),
  autoHighlight: /* @__PURE__ */ opt.value<boolean | 'always'>({
    bare: true,
    default: false,
  }),
  keepHighlight: /* @__PURE__ */ opt.boolean({ default: false }),
  openOnInputClick: /* @__PURE__ */ opt.boolean({ default: false }),
  submitOnItemClick: /* @__PURE__ */ opt.boolean({ default: false }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
})

interface AutocompleteView extends ComboboxView {
  /** The inline completion the input shows over the typed value. */
  readonly inlineValue: string
}

const behaviorOf = (options: Flags) =>
  getAutocompleteBehavior(options.mode as AutocompleteMode, options.readOnly)
const typed = (state: ComboboxView) => String(state.value ?? '')

/** Autocomplete is a combobox without a selection: its value is the input's. */
export const autocompleteKind: ComboboxKind = {
  selectionMode: () => 'none',
  selected: () => null,
  input: (state, options) =>
    String(
      resolveAutocompleteInputValue({
        enableInline: behaviorOf(options).enableInline,
        inlineInputValue: (state as AutocompleteView).inlineValue ?? '',
        isControlled: options.value !== undefined,
        value: options.value,
        internalValue: typed(state),
      }) ?? '',
    ),
  aria: (state, options) => {
    const { staticItems } = behaviorOf(options)
    return {
      autoHighlight:
        options.autoHighlight === true ? 'input-change' : options.autoHighlight || false,
      keepHighlight: options.keepHighlight,
      openOnInputClick: options.openOnInputClick,
      itemToStringLabel: options.itemToStringValue,
      itemToStringValue: options.itemToStringValue,
      controlledSelectedValue: undefined,
      hasInputValue: true,
      fillInputOnItemPress: true,
      submitOnItemClick: options.submitOnItemClick,
      autoComplete: options.mode,
      filter: resolveAutocompleteFilter(
        staticItems,
        options.filter,
        getFilter({ locale: options.locale }).contains,
      ),
      filterQuery:
        options.mode === 'both'
          ? resolveAutocompleteQuery({
              isControlled: options.value !== undefined,
              value: options.value,
              internalValue: typed(state),
            })
          : undefined,
    }
  },
  changeSelected: () => {},
  changeInput: (kernel, value, details) => {
    kernel.set('inlineValue', '')
    kernel.change('value', value, { reason: details.reason, event: details.event, shared: details })
  },
  itemHighlighted: (kernel, value, details) => {
    const options = kernel.options
    const completion = resolveInlineCompletion({
      enableInline: behaviorOf(options).enableInline,
      highlightedValue: value,
      reason: details.reason,
      itemToStringValue: options.itemToStringValue,
    })
    if (completion !== undefined) kernel.set('inlineValue', completion)
  },
  // A controlled value, or inline completion turned off, drops the completion once the change has
  // rendered (upstream's passive effect), after the highlight it reports.
  setup: (kernel, runtime) => {
    let last: unknown[] | undefined
    return kernel.instance.watch((tracker) => {
      const options = kernel.instance.view(tracker).options as Flags
      const controlled = options.value !== undefined
      const inline = behaviorOf(options).enableInline
      const next = [options.value, controlled, inline]
      const changed =
        last !== undefined && next.some((entry, index) => !Object.is(entry, last![index]))
      last = next
      if (!changed || (!controlled && inline)) return
      runtime.afterEffects(() => {
        if ((kernel.instance.state as AutocompleteView).inlineValue !== '') {
          kernel.set('inlineValue', '')
        }
      })
    })
  },
}

/**
 * Autocomplete as a primitive (BN-490): the Combobox's runtime and parts without a selection, the
 * input value as its `value`, with inline completion over it in the `inline` and `both` modes.
 */
export const autocompletePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'autocomplete',
  options: autocompleteOptions,
  uses: /* @__PURE__ */ comboboxUses(autocompleteKind),
  state: (options: Flags) => ({ ...comboboxState(options), inlineValue: '' }),
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ comboboxApi(autocompleteKind),
  slots: (slot) => ({
    ...comboboxSlots(slot, autocompleteKind),
    value: slot({
      state: (state: ComboboxView, options: Flags) => ({
        value: autocompleteKind.input(state, options),
      }),
    }),
  }),
})

/** The element each part renders as. */
export const autocompleteTags = {
  input: 'input',
  trigger: 'button',
  inputGroup: 'div',
  clear: 'button',
  status: 'div',
  empty: 'div',
  label: 'div',
  icon: 'span',
  portal: 'div',
  backdrop: 'div',
  positioner: 'div',
  popup: 'div',
  list: 'div',
  item: 'div',
  group: 'div',
  groupLabel: 'div',
  row: 'div',
  separator: 'div',
  arrow: 'div',
  hiddenInput: 'input',
  value: 'span',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const autocompleteSamples = {
  value: ['', 'a'],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'letter'],
}

export const autocompleteTree: PartTree = {
  component: 'Autocomplete',
  root: {
    part: 'Root',
    props: { items: ['a', 'b', 'c'] },
    options: true,
    children: [
      {
        part: 'InputGroup',
        children: [
          { part: 'Input', props: { 'aria-label': 'Letter' } },
          { part: 'Clear' },
          { part: 'Trigger', children: [{ part: 'Icon' }] },
        ],
      },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'Empty', children: ['None'] },
                  {
                    part: 'List',
                    fn: { args: ['$item'] },
                    children: [
                      {
                        part: 'Item',
                        bind: {
                          key: '$item',
                          value: '$item',
                          disabled: {
                            when: ['itemDisabled', '$item=b'],
                            value: true,
                            otherwise: false,
                          },
                        },
                        children: [{ read: '$item' }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
