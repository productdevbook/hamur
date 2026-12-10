import {
  REASONS,
  getColorPickerFormValue,
  getColorSwatchModel,
  getColorSwatchPickerModel,
  isColorSwatchChecked,
  isRadioGroupDirty,
  isRadioGroupFilled,
  parseColor,
  styleToString,
  toNativeEvent,
  toWorkingColor,
} from '@hamur/ui-core'
import type {
  Color,
  ColorNameLabels,
  ColorPickerModel,
  ColorSwatchModel,
  ColorSwatchPickerChangeReason,
  ColorSwatchPickerItem,
  ColorSwatchPickerModel,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import {
  ColorSwatchPickerController,
  FormResetListener,
  createColorPickerPartDetails,
} from './colorPicker'
import type { ColorPickerActions } from './colorPicker'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'
const colorSwatchPickerOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<string | null, ColorSwatchPickerChangeReason>({
    controlled: true,
    default: null,
    reasons: [REASONS.itemPress, REASONS.keyboard, REASONS.none],
    doc: 'The checked color, or `null` for none.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the color.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose a color before submitting a form.',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the arrow keys wrap from the last item to the first and back.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<ColorNameLabels> | undefined>({
    doc: "The color name words of the items' names.",
  }),
  getColorName: /* @__PURE__ */ opt.callback<(color: Color) => string>({
    doc: "Names an item's color in place of the generated name.",
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale of the transparency percentage in the names.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  /** The text direction, which the arrow keys follow. */
  direction: /* @__PURE__ */ opt.value<'ltr' | 'rtl'>({ internal: true, default: 'ltr' }),
  /** The locale the renderer formats with while hydrating when `locale` is not given. */
  formatLocale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({ internal: true }),
  /** The model of the `ColorPicker.Root` the picker is placed within, from the renderer. */
  picker: /* @__PURE__ */ opt.value<ColorPickerModel | undefined>({ internal: true }),
  /** The actions of that `ColorPicker.Root`: its color is the value. */
  pickerActions: /* @__PURE__ */ opt.value<ColorPickerActions | undefined>({ internal: true }),
})

type PickerFlags = ResolvedOptions<typeof colorSwatchPickerOptions> & {
  readonly defaultValue?: string | null | undefined
}

export interface ColorSwatchPickerRuntime {
  modelKey?: unknown[]
  model?: ColorSwatchPickerModel
  swatchKey?: unknown[]
  swatches?: Map<string, ColorSwatchModel>
}

export interface ColorSwatchPickerView {
  readonly value: string | null | undefined
  /** The registered items in document order. */
  readonly items: readonly ColorSwatchPickerItem[]
  readonly field: FieldState
  readonly runtime: ColorSwatchPickerRuntime
}

const same = (a: unknown[] | undefined, b: unknown[]) =>
  a !== undefined && a.every((part, index) => Object.is(part, b[index]))

/** Whether the picker is placed in a `ColorPicker.Root`, whose value it reads and sets. */
const inPicker = (options: PickerFlags) => options.picker !== undefined

/** The checked color: the picker's inside a `ColorPicker.Root`, else the value. */
export const getColorSwatchPickerValue = (state: ColorSwatchPickerView, options: PickerFlags) =>
  options.picker ? options.picker.value : (state.value ?? null)

/** Whether the picker ignores user interaction: its own, its `ColorPicker.Root`'s or its Field's. */
export const isColorSwatchPickerDisabled = (state: ColorSwatchPickerView, options: PickerFlags) =>
  options.picker
    ? options.picker.disabled || options.disabled
    : Boolean(state.field.disabled || options.disabled)

const isReadOnly = (options: PickerFlags) =>
  options.picker ? options.picker.readOnly || options.readOnly : options.readOnly

const isRequired = (options: PickerFlags) => !inPicker(options) && options.required

/** The checked index and the tab stop of the registered items, kept while their inputs are equal. */
export function colorSwatchPickerModel(state: ColorSwatchPickerView, options: PickerFlags) {
  const { runtime } = state
  const value = getColorSwatchPickerValue(state, options)
  const disabled = isColorSwatchPickerDisabled(state, options)
  const key = [value, state.items, disabled]
  if (runtime.model && same(runtime.modelKey, key)) return runtime.model
  runtime.modelKey = key
  runtime.model = getColorSwatchPickerModel({ value, items: state.items, disabled })
  return runtime.model
}

/** An item's swatch: its name and `--color`, one per color while the names' inputs are equal. */
function swatchOf(state: ColorSwatchPickerView, options: PickerFlags, color: string) {
  const { runtime } = state
  const { picker } = options
  const labels = options.labels ?? picker?.labels
  const locale = options.formatLocale ?? picker?.locale
  const getColorName = options.getColorName ?? picker?.getColorName
  const key = [labels, locale, getColorName]
  if (!runtime.swatches || !same(runtime.swatchKey, key)) {
    runtime.swatchKey = key
    runtime.swatches = new Map()
  }
  let swatch = runtime.swatches.get(color)
  if (!swatch) {
    swatch = getColorSwatchModel({ color, labels, locale, getColorName })
    runtime.swatches.set(color, swatch)
  }
  return swatch
}

interface ItemProps {
  value?: string | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

function itemOf(state: ColorSwatchPickerView, options: PickerFlags, props: ItemProps) {
  const value = props.value as string
  const model = colorSwatchPickerModel(state, options)
  const rootDisabled = isColorSwatchPickerDisabled(state, options)
  const index = state.items.findIndex((item) => item.value === value)
  return {
    checked: isColorSwatchChecked(value, getColorSwatchPickerValue(state, options)),
    disabled: rootDisabled || Boolean(props.disabled),
    tabStop: index !== -1 && index === model.tabStopIndex && !rootDisabled,
  }
}

export interface ColorSwatchPickerApi {
  readonly controller: ColorSwatchPickerController
  /** Asks for an item's color: the picker's `setColor` and commit, else `onValueChange`. */
  select(value: string, reason: ColorSwatchPickerChangeReason, event: Event): boolean
  /** The form's `reset`: the uncontrolled starting value, with reason `none`. */
  reset(event: Event): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

type PickerField = Pick<FieldLike, 'setTouched' | 'setFocused' | 'validationMode' | 'validation'>

const controllers = new WeakMap<AnyInstance, ColorSwatchPickerController>()

function controllerOf(
  instance: AnyInstance,
  api: () => ColorSwatchPickerApi,
  setItems: (items: readonly ColorSwatchPickerItem[]) => void,
) {
  let controller = controllers.get(instance)
  if (!controller) {
    controller = new ColorSwatchPickerController(() => {
      const state = instance.state as ColorSwatchPickerView
      const options = instance.options as PickerFlags
      return {
        value: getColorSwatchPickerValue(state, options),
        disabled: isColorSwatchPickerDisabled(state, options),
        readOnly: isReadOnly(options),
        loopFocus: options.loopFocus,
        rtl: options.direction === 'rtl',
        format: undefined,
        select: (value, reason, event) => api().select(value, reason, event),
        onItemsChange: setItems,
      }
    })
    controllers.set(instance, controller)
  }
  return controller
}

const COLOR_SWATCH_PICKER_FIELD: GroupFieldKind = {
  value: (instance) =>
    getColorSwatchPickerValue(
      instance.state as ColorSwatchPickerView,
      instance.options as PickerFlags,
    ),
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as PickerFlags).name,
  }),
  formValue: (value) => value,
  filled: isRadioGroupFilled,
  dirty: isRadioGroupDirty,
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as PickerFlags).name,
  control: (instance) => controllers.get(instance)?.getTabStopElement() ?? null,
}

/**
 * A ColorSwatchPicker's side of its Field (`GroupFieldLink`) outside a `ColorPicker.Root`: the
 * group is the Field's control, as RadioGroup's. Inside one the picker is the Field's control, and
 * a renderer writes and syncs no link.
 */
export class ColorSwatchPickerFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, COLOR_SWATCH_PICKER_FIELD)
  }
}

const flag = (on: boolean) => (on ? '' : undefined)

/**
 * ColorSwatchPicker as a primitive (01 · The primitive): a radio group of preset colors, checked
 * by parsed equality, with `ColorSwatchPickerController`'s keys and presses. Outside a
 * `ColorPicker.Root` the Root is its Field's control (`ColorSwatchPickerFieldLink`) and the hidden
 * input (`input`, which a renderer renders after the Root) submits the value; inside one (the
 * internal `picker` and `pickerActions` options) it reads and sets the picker's color and renders
 * no input.
 */
export const colorSwatchPickerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-swatch-picker',
  options: colorSwatchPickerOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'input',
      value: getColorSwatchPickerValue,
      disabled: isColorSwatchPickerDisabled,
    }),
  ],
  state: () => ({
    items: [] as readonly ColorSwatchPickerItem[],
    runtime: {} as ColorSwatchPickerRuntime,
  }),
  api: (context): ColorSwatchPickerApi => {
    const { instance } = context
    const state = () => instance.state as ColorSwatchPickerView
    const options = () => instance.options as PickerFlags
    const self = () => instance.api as unknown as ColorSwatchPickerApi
    return {
      controller: controllerOf(instance, self, (items) => context.set('items', items)),
      select(next, reason, event) {
        const { picker, pickerActions } = options()
        if (picker && pickerActions) {
          const parsed = parseColor(next)
          if (!parsed) return false
          const color = toWorkingColor(parsed, picker.colorSpace, picker.color)
          const kept = pickerActions.setColor(
            color,
            createColorPickerPartDetails(reason, color, event),
          )
          if (kept) pickerActions.commit(reason, event)
          return kept
        }
        if (next === (state().value ?? null)) return true
        return context.change('value', next, { reason, event })
      },
      reset(event) {
        const next = options().defaultValue ?? null
        if (next === (state().value ?? null)) return
        context.change('value', next, { reason: REASONS.none, event })
      },
    } as ColorSwatchPickerApi
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'radiogroup',
        // The group's `id` is the author's.
        id: () => undefined,
        'aria-required': (_, options) => (isRequired(options) ? 'true' : undefined),
        'aria-disabled': (state, options) =>
          isColorSwatchPickerDisabled(state, options) ? 'true' : undefined,
        'aria-readonly': (_, options) => (isReadOnly(options) ? 'true' : undefined),
        // Only the hidden input carries the Field's invalid state.
        'aria-invalid': () => undefined,
        'data-disabled': (state, options) => flag(isColorSwatchPickerDisabled(state, options)),
        'data-readonly': (_, options) => flag(isReadOnly(options)),
        'data-required': (_, options) => flag(isRequired(options)),
      },
      on: {
        focusout(event, { el, api, state, options }) {
          if (inPicker(options)) return
          if (contains(el, (event as FocusEvent).relatedTarget as Element | null)) return
          const field = (api as ColorSwatchPickerApi).fieldScope() as PickerField | undefined
          field?.setTouched(true)
          field?.setFocused(false)
          if (field?.validationMode === 'onBlur') {
            field.validation.commit(getColorSwatchPickerValue(state, options))
          }
        },
      },
      state: (state, options) => ({
        disabled: isColorSwatchPickerDisabled(state, options),
        readOnly: isReadOnly(options),
        required: isRequired(options),
      }),
    }),
    item: slot({
      props: {
        value: /* @__PURE__ */ opt.string({ doc: "The item's color, any CSS color string." }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the item cannot be checked.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'radio',
        'aria-checked': (state, options, props) => String(itemOf(state, options, props).checked),
        'aria-disabled': (state, options, props) =>
          itemOf(state, options, props).disabled ? 'true' : undefined,
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (props['aria-labelledby'] == null
            ? swatchOf(state, options, props.value as string).label
            : undefined),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        tabindex: (state, options, props) => (itemOf(state, options, props).tabStop ? '0' : '-1'),
        type: (_, __, props) => (props.nativeButton ? 'button' : undefined),
        style: (state, options, props) =>
          styleToString({ '--color': swatchOf(state, options, props.value as string).css }),
        'data-checked': (state, options, props) => flag(itemOf(state, options, props).checked),
        'data-unchecked': (state, options, props) => flag(!itemOf(state, options, props).checked),
        'data-disabled': (state, options, props) => flag(itemOf(state, options, props).disabled),
      },
      on: {
        click(event, { api, props }) {
          const handlers = (api as ColorSwatchPickerApi).controller.getItemProps(handled(props))
          ;(handlers.onClick as (event: Event) => void)(event)
        },
        keydown(event, { el, api, props }) {
          const handlers = (api as ColorSwatchPickerApi).controller.getItemProps(handled(props))
          ;(handlers.onKeyDown as (event: { nativeEvent: Event; currentTarget: Element }) => void)({
            nativeEvent: event,
            currentTarget: el,
          })
        },
      },
      bind: (el, part) => {
        const { controller } = part.api as unknown as ColorSwatchPickerApi
        let release: (() => void) | undefined
        let value: string | undefined
        let disabled: boolean | undefined
        const sync = () => {
          const props = part.props as ItemProps
          if (release && value === props.value && disabled === Boolean(props.disabled)) return
          release?.()
          value = props.value
          disabled = Boolean(props.disabled)
          release = controller.registerItem(el as HTMLElement, value as string, disabled)
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
        }
      },
      state: (state, options, props) => {
        const item = itemOf(state, options, props)
        return { checked: item.checked, disabled: item.disabled }
      },
    }),
    input: slot({
      attrs: {
        value: (state, options) =>
          getColorPickerFormValue(getColorSwatchPickerValue(state, options)),
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        required: (_, options) => flag(options.required),
        readonly: (_, options) => flag(isReadOnly(options)),
        disabled: (state, options) => flag(isColorSwatchPickerDisabled(state, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) => hiddenInputStyle(Boolean(state.field.name ?? options.name)),
      },
      on: {
        focus(_, { api }) {
          ;(api as ColorSwatchPickerApi).controller.getTabStopElement()?.focus()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
        input(event, { el, api, state, options }) {
          const native = toNativeEvent(event)
          if (
            native.defaultPrevented ||
            isColorSwatchPickerDisabled(state, options) ||
            isReadOnly(options)
          ) {
            return
          }
          const raw = (el as HTMLInputElement).value.trim()
          if (raw !== '' && parseColor(raw)) {
            ;(api as ColorSwatchPickerApi).select(raw, REASONS.none, native)
          }
        },
      },
      bind: (el, part) => {
        const api = part.api as unknown as ColorSwatchPickerApi
        const listener = new FormResetListener((event) => api.reset(event))
        listener.sync(el as HTMLInputElement)
        const stop = part.watchProps?.(() => listener.sync(el as HTMLInputElement))
        return () => {
          stop?.()
          listener.dispose()
        }
      },
    }),
  }),
})

const handled = (props: ItemProps) => ({
  value: props.value as string,
  disabled: Boolean(props.disabled),
  tabStop: false,
  label: '',
  named: true,
  css: '',
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const colorSwatchPickerTags = { root: 'div', item: 'span', input: 'input' } as const

const FIELD_ATTRIBUTES = [
  'data-touched',
  'data-dirty',
  'data-filled',
  'data-focused',
  'data-valid',
  'data-invalid',
]

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const colorSwatchPickerDocs = {
  component: 'ColorSwatchPicker',
  source: 'packages/ui-dom/src/color-swatch-picker.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'ColorSwatchPickerRoot',
      description:
        "A radio group of preset colors, checked by parsed equality. Inside `ColorPicker.Root` it reads\nand sets the picker's color and renders no hidden input of its own.\nRenders a `<div>` element (and a hidden `<input>` beside it outside a picker).",
      options: true,
      attributes: {
        'data-disabled': 'Present when the swatch picker is disabled.',
        'data-readonly': 'Present when the swatch picker is read-only.',
      },
      internal: ['data-required', ...FIELD_ATTRIBUTES],
      accepted: ['id'],
      props: {
        value: {
          type: 'string | null',
          description:
            "The checked color, or `null` for none. Use when controlled. Inside `ColorPicker.Root` the\npicker's color.",
        },
        defaultValue: {
          type: 'string | null',
          default: 'null',
          description:
            'The checked color when the component is initially rendered. Use when uncontrolled.',
        },
        onValueChange: {
          type: '((value: string | null, eventDetails: ColorSwatchPickerRootChangeEventDetails) => void)',
          description: "Event handler called when an item is checked, with the item's `value`.",
        },
        readOnly: {
          description:
            'Whether the user should be unable to change the color. The items stay focusable.',
        },
        labels: {
          type: 'Partial<ColorNameLabels>',
          description: "The color name words of the items' names, in English by default.",
        },
        getColorName: { type: '((color: Color) => string)' },
        locale: { type: 'Intl.LocalesArgument' },
        name: {
          description:
            'Identifies the field when a form is submitted. Not used inside `ColorPicker.Root`.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the hidden input element.',
        },
      },
    },
    Item: {
      slot: 'item',
      export: 'ColorSwatchPickerItem',
      description:
        "A preset color: a radio named by the color's description (or its `aria-label`), checked when\nits color equals the value.\nRenders a `<span>` element.",
      attributes: {
        'data-checked': "Present when the item's color is the value.",
        'data-unchecked': "Present when the item's color is not the value.",
        'data-disabled': 'Present when the item or the swatch picker is disabled.',
      },
      cssVariables: {
        '--color': { description: "The item's color.", type: 'color' },
      },
      props: {
        value: { required: true },
        disabled: { description: 'Whether the item cannot be checked. Arrow keys skip it.' },
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const colorSwatchPickerSamples = {
  value: [null, '#FF0000'],
  defaultValue: [undefined, '#00ff00'],
}

export const colorSwatchPickerTree: PartTree = {
  component: 'ColorSwatchPicker',
  root: {
    part: 'ColorPicker.Root',
    when: 'picker',
    props: { 'aria-label': 'Background', defaultValue: '#00ff00' },
    children: [
      {
        part: 'Field.Root',
        keep: true,
        when: ['field', '!picker'],
        props: { name: 'preset' },
        children: [
          { part: 'Field.Label', children: ['Preset'] },
          {
            part: 'Root',
            keep: true,
            options: true,
            bind: { value: 'value', 'aria-label': { when: '!field', value: 'Preset' } },
            handlers: { onValueChange: 'value?' },
            children: [
              {
                part: 'Item',
                props: { value: '#ff0000' },
                bind: { 'aria-label': { when: 'named', value: 'Red' } },
              },
              { part: 'Item', props: { value: '#00ff00' } },
              { part: 'Item', props: { value: 'rgb(0 0 255 / 50%)' } },
            ],
          },
          { part: 'Field.Description', children: ['One of three colors'] },
        ],
      },
    ],
  },
}
