import { h, inject, nextTick, onMounted, onUpdated, provide, shallowRef, watch } from 'vue'
import type { ComputedRef, InjectionKey, ShallowRef, VNode } from 'vue'
import {
  getSerializedSelectValue,
  handleHiddenInputInvalid,
  hasSelectedValue,
  isGroupedItems,
  stringifyAsValue,
  styleToString,
} from '@hamur/ui-core'
import { SelectFieldLink, getSelectCollection, selectValueOf } from '@hamur/ui-dom/select'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import {
  createVirtualizerHost,
  createVirtualizerRegistry,
  getVirtualizerValueKey,
} from '@hamur/ui-dom/virtualizer-host'
import { platform } from '@hamur/ui-utils/platform'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useFieldContext, useFormContext, useLabelableContext, useLabelableId } from '../internals'
import type { RootCapability } from '../primitive'
import { formControl, toFieldLike, toLabelableLike, useSelect } from '../primitive-form'
import { isServerRendering } from '../server'
import { toVueProps } from '../useRender'
import { getHiddenInputType } from '../valuePopup'
import { provideVirtualizerHost } from '../virtualizer/host'

interface SelectIds {
  readonly id: ComputedRef<string>
  readonly labelId: ShallowRef<string | undefined>
}

const SelectIdsKey: InjectionKey<SelectIds> = Symbol('SelectIds')

/** The root's id (the trigger's, and the id a label points to) and the id of its `Select.Label`. */
export const useSelectIds = () => inject(SelectIdsKey, undefined)

/** What a browser's focus does to a scroller: nothing for an item in view; for one out of view the middle (Firefox: the closest edge), else the closest edge. */
function scrollOptionIntoFocusView(scroller: HTMLElement, item: HTMLElement) {
  const box = scroller.getBoundingClientRect()
  const rect = item.getBoundingClientRect()
  const top = box.top + scroller.clientTop
  const bottom = top + scroller.clientHeight
  if (rect.top >= top && rect.bottom <= bottom) return
  const outside = rect.bottom <= top || rect.top >= bottom
  if (outside && !platform.engine.gecko) {
    scroller.scrollTop += rect.top + rect.height / 2 - (top + scroller.clientHeight / 2)
  } else if (rect.top < top) {
    scroller.scrollTop -= top - rect.top
  } else {
    scroller.scrollTop += rect.bottom - bottom
  }
}

/**
 * The trigger is its Field's control (`SelectFieldLink`); the root renders the hidden inputs a
 * form reads and autofills, and shares its Virtualizer registry with a `Virtualizer` in the list.
 */
export const selectRoot: RootCapability = {
  deferred: ['id', 'modal', 'disabled'],
  outside:
    'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
  props: { inputRef: formControl.props.inputRef },
  setup(instance, props, _attrs) {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = useLabelableContext()
    const id = useLabelableId({ id: () => props.id as string | undefined }) as ComputedRef<string>
    const labelId = shallowRef<string | undefined>(undefined)
    provide(SelectIdsKey, { id, labelId })
    const value = useSelect(instance, (view) => selectValueOf(view.state, view.options))
    const api = () => instance.api as unknown as SelectRuntime
    const link = new SelectFieldLink(instance)
    const fieldLike = toFieldLike(field)
    const base = toLabelableLike(labelable)
    const labelableLike = {
      get controlId() {
        return base.controlId
      },
      get labelId() {
        return base.labelId ?? labelId.value
      },
      registerControlId: base.registerControlId,
      resetControlId: base.resetControlId,
      getDescriptionProps: base.getDescriptionProps,
    }
    provideVirtualizerHost(
      createVirtualizerHost({
        componentName: 'Select',
        itemAria: 'set',
        registry: isServerRendering() ? createVirtualizerRegistry() : api().virtualizer,
        getItemKey: (item: { value: unknown }, index: number) =>
          getVirtualizerValueKey(item.value, index),
      }),
      () => {
        const items = props.items
        return {
          collection: getSelectCollection(items),
          groups: Array.isArray(items) && isGroupedItems(items) ? items : null,
          activeItem: null,
          columns: null,
        }
      },
    )
    let latest: Parameters<SelectFieldLink['write']>[0] | undefined
    // After the items' refs of the same commit: a selected item that left resets the value.
    const commit = () => {
      api().flushItems()
      if (latest) link.sync(latest)
    }
    onMounted(commit)
    onUpdated(commit)
    // A hidden list keeps its offset, and Firefox brings it back even when the box is rebuilt (Vue's
    // comment anchors keep the child-index path). React-next highlights while the popup is hidden,
    // so only the initial focus a frame later scrolls the item, as a browser's focus does; Vue
    // shows the popup first, so its highlight scrolls from the old offset, to the nearest edge.
    const mounted = useSelect(instance, (view) => Boolean(view.state.mounted))
    watch(
      mounted,
      (now) => {
        if (!now) return
        const { popupElement, listElement, alignActive } = api().store.state
        if (platform.engine.gecko) {
          for (const element of [popupElement, listElement] as (HTMLElement | null)[]) {
            if (element && element.scrollTop !== 0) element.scrollTop = 0
          }
        }
        const scroller = (listElement ?? popupElement) as HTMLElement | null
        if (!scroller || alignActive) return
        const offset = scroller.scrollTop
        queueMicrotask(() => {
          const focused = scroller.ownerDocument.activeElement
          if (!platform.engine.gecko) scroller.scrollTop = offset
          if (focused?.getAttribute('role') === 'option' && scroller.contains(focused)) {
            scrollOptionIntoFocusView(scroller, focused as HTMLElement)
          }
        })
      },
      { flush: 'post' },
    )
    const { validation } = field
    const setHiddenInput = (element: any) => {
      validation.inputRef.current = element
      const ref = props.inputRef as any
      if (typeof ref === 'function') ref(element)
      else if (ref) ref.current = element
    }
    return {
      attrs(rest) {
        latest = {
          id: id.value,
          field: fieldLike as never,
          form,
          labelable: labelableLike,
          scope: undefined,
          disabled: Boolean(props.disabled),
        }
        link.write(latest)
        return rest
      },
      after() {
        const multiple = Boolean(props.multiple)
        const required = Boolean(props.required)
        const readOnly = Boolean(props.readOnly)
        const disabled = Boolean(field.disabled.value || props.disabled)
        const name = field.name.value ?? (props.name as string | undefined)
        const itemToStringValue = props.itemToStringValue as never
        const current = value.value
        const filled = hasSelectedValue(
          current,
          multiple ? 'multiple' : 'single',
          itemToStringValue,
        )
        const serialized = getSerializedSelectValue(current, multiple, itemToStringValue)
        const formId = props.form as string | undefined
        // React's `onChange` of a text input is the `input` event.
        const { onChange: _change, ...rest } = toVueProps(
          validation.getValidationProps(disabled, {
            onFocus() {
              api().focusTrigger()
            },
          }),
        )
        const onInput = (event: Event) => {
          const input = event.currentTarget as HTMLInputElement
          // A controlled input shows the value the select holds again once its handler ran.
          void nextTick(() => {
            const next = getSerializedSelectValue(value.value, multiple, itemToStringValue)
            if (input.value !== next) input.value = next
          })
          if (event.defaultPrevented || disabled || readOnly) return
          api().autofill(input.value, event)
        }
        const nodes: VNode[] = [
          h('input', {
            ...rest,
            onInput,
            id: multiple || name == null ? `${id.value}-hidden-input` : undefined,
            form: formId,
            name: multiple ? undefined : name,
            type: getHiddenInputType(
              field.provided,
              name,
              props.autoComplete as string | undefined,
              required,
              props.inputRef,
            ),
            autocomplete: props.autoComplete,
            value: serialized,
            disabled,
            required: required && !(multiple && filled),
            readonly: readOnly,
            ref: setHiddenInput,
            style: styleToString(
              (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
            ),
            onInvalid: handleHiddenInputInvalid,
            tabindex: -1,
            'aria-hidden': true,
          }),
        ]
        if (multiple && name && Array.isArray(current)) {
          for (const entry of current) {
            const text = stringifyAsValue(entry, itemToStringValue)
            nodes.push(
              h('input', {
                key: text,
                type: 'hidden',
                form: formId,
                name,
                value: text,
                disabled,
              }),
            )
          }
        }
        return nodes
      },
    }
  },
}
