import {
  DestroyRef,
  Directive,
  ElementRef,
  HostAttributeToken,
  afterNextRender,
  inject,
} from '@angular/core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { isColorPickerPartNamed } from '@hamur/ui-dom'
import {
  colorPickerPrimitive,
  getColorPickerPopupInitialFocus,
  getColorPickerPopupLabel,
  getColorPickerTriggerProps,
} from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { injectColorPickerRootContext } from '../internals/colorPickerContext'
import type { ColorPickerRootContext } from '../internals/colorPickerContext'
import { createBaseUiId } from '../internals/ids'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { Root } from '../internals/primitive'
import { providePopupPortal } from '../internals/primitive-popup'
import { providePopupPositioner } from '../internals/primitive-popup-anchored'
import { withAdded } from '../internals/popupAdded'
import type { PartHooks } from '../internals/primitive'
import {
  PopoverClose,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '../popover/parts'
import { useTextContent } from './colorPickerParts'

interface Picker {
  root: Root
  context: ColorPickerRootContext
}

const pickers = new WeakMap<object, Picker>()

/**
 * The picker of a part that extends a Popover part, whose hooks run while the part is constructed,
 * before the fields of the subclass exist. The first call is in the constructor (an injection
 * context).
 */
function pickerOf(owner: object): Picker {
  let picker = pickers.get(owner)
  if (!picker) {
    picker = { root: injectRoot(colorPickerPrimitive), context: injectColorPickerRootContext() }
    pickers.set(owner, picker)
  }
  return picker
}

/** The names the template wrote on the element: the DOM of a hydrating client also has the server part's own. */
function authoredAttributes() {
  const written = {
    'aria-label': inject(new HostAttributeToken('aria-label'), { optional: true }),
    'aria-labelledby': inject(new HostAttributeToken('aria-labelledby'), { optional: true }),
  }
  return (name: 'aria-label' | 'aria-labelledby') => written[name] ?? undefined
}

const api = (root: Root) => instanceOf(root).api as unknown as ColorPickerApi
const asInstance = (view: unknown) => view as AnyInstance

/**
 * A button that opens the popup. It is named "Choose color" with the color's name ("Choose color,
 * dark blue") unless it has text or `aria-label`; a `ColorPicker.Swatch` inside shows the color.
 * Apply it to a `button` inside the Root.
 */
@Directive({ selector: '[hamurColorPickerTrigger]', exportAs: 'hamurColorPickerTrigger' })
export class ColorPickerTrigger extends PopoverTrigger {
  protected partHooks(): PartHooks {
    const { root, context } = pickerOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const text = useTextContent(host)
    const authored = authoredAttributes()
    const generated = createBaseUiId()
    const triggerId = () => this.id() ?? generated
    const props = derived(root, (instance, tracker) =>
      getColorPickerTriggerProps(asInstance(instance.view(tracker)), {
        named: isColorPickerPartNamed({
          label: authored('aria-label'),
          labelledBy: authored('aria-labelledby'),
          text: text(),
        }),
        id: triggerId(),
        disabled: this.disabled(),
      }),
    )
    return withAdded(
      {
        // Read while the trigger is constructed: the value is not read before the inputs are bound.
        props: () => ({ key: triggerId(), disabled: context.disabled() || this.disabled() }),
      },
      () => {
        const {
          'aria-label': label,
          'aria-labelledby': labelledBy,
          'data-empty': empty,
        } = props().value
        return { 'aria-label': label, 'aria-labelledby': labelledBy, 'data-empty': empty }
      },
    )
  }

  constructor() {
    super()
    const { root } = pickerOf(this)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const destroyRef = inject(DestroyRef)
    afterNextRender(() => {
      api(root).setElement('trigger', host)
      destroyRef.onDestroy(() => api(root).setElement('trigger', null))
    })
  }
}

/**
 * Renders the popup in a `div` appended to the container while it is mounted: `Popover.Portal`.
 * Apply it to an `ng-template`.
 */
@Directive({
  selector: 'ng-template[hamurColorPickerPortal]',
  exportAs: 'hamurColorPickerPortal',
  providers: [providePopupPortal(() => ColorPickerPortal)],
})
export class ColorPickerPortal extends PopoverPortal {}

/** Positions the popup against the Trigger: `Popover.Positioner`. Apply it to a `div`. */
@Directive({
  selector: '[hamurColorPickerPositioner]',
  exportAs: 'hamurColorPickerPositioner',
  providers: [providePopupPositioner(() => ColorPickerPositioner)],
})
export class ColorPickerPositioner extends PopoverPositioner {}

/**
 * The dialog that holds the editor parts, named by the Root's label. Focus moves to the Area's x
 * input when it opens, else to `ColorPicker.Input`. Apply it to a `div` inside the positioner.
 */
@Directive({ selector: '[hamurColorPickerPopup]', exportAs: 'hamurColorPickerPopup' })
export class ColorPickerPopup extends PopoverPopup {
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  protected partHooks(): PartHooks {
    const { root } = pickerOf(this)
    const authored = authoredAttributes()
    const label = derived(root, (instance, tracker) =>
      getColorPickerPopupLabel(asInstance(instance.view(tracker))),
    )
    return withAdded(
      {
        props: () => ({
          initialFocus:
            this.initialFocus() === undefined
              ? () => getColorPickerPopupInitialFocus(instanceOf(root), this.hostElement) ?? true
              : this.initialFocus(),
        }),
      },
      () => {
        const { label: text, labelledBy } = label().value
        const named = authored('aria-label') != null || authored('aria-labelledby') != null
        return {
          'aria-label': named || labelledBy ? undefined : text,
          'aria-labelledby': named ? undefined : labelledBy,
          // The popup is portaled: its focus reaches the picker as React's portal events bubble.
          onFocusIn: () => api(root).focusIn(),
          onFocusOut: (event: FocusEvent) => api(root).focusOut(event.relatedTarget),
        }
      },
    )
  }
}

/** Closes the popup: `Popover.Close`. Apply it to a `button`. */
@Directive({ selector: '[hamurColorPickerClose]', exportAs: 'hamurColorPickerClose' })
export class ColorPickerClose extends PopoverClose {}
