import { Component, Directive } from '@angular/core'
import type { Type } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Autocomplete, AutocompleteRoot } from '../src/autocomplete'
import { CollapsibleRoot, CollapsibleTrigger } from '../src/collapsible'
import { Combobox, ComboboxPositioner, provideDefaultInputs } from '../src/combobox'
import { Menu, MenuPositioner } from '../src/menu'
import { NavigationMenu, NavigationMenuPositioner } from '../src/navigation-menu'
import { Popover, PopoverPositioner } from '../src/popover'
import { Select, SelectPositioner } from '../src/select'
import { Slider, SliderRoot } from '../src/slider'
import { Toast, ToastProvider, createToastManager, injectToastManager } from '../src/toast'
import type { ToastManager } from '../src/toast'
import { Tooltip, TooltipPositioner, TooltipProvider } from '../src/tooltip'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

// A wrapping directive per part, as a styled layer writes one: the Base UI part is a host
// directive, and the wrapper gives some of its inputs another default. The defaults differ from
// Base UI's (`sideOffset` 0, `align` `center` or `start`) and from the bound values below.
const DEFAULTS = { sideOffset: 7, align: 'end' } as const
const POSITIONER_INPUTS = ['sideOffset', 'align']

@Directive({
  selector: '[uiSelectContent]',
  hostDirectives: [
    { directive: SelectPositioner, inputs: [...POSITIONER_INPUTS, 'alignItemWithTrigger'] },
  ],
  providers: [provideDefaultInputs(SelectPositioner, DEFAULTS)],
})
class UiSelectContent {}

@Directive({
  selector: '[uiComboboxContent]',
  hostDirectives: [{ directive: ComboboxPositioner, inputs: POSITIONER_INPUTS }],
  providers: [provideDefaultInputs(ComboboxPositioner, DEFAULTS)],
})
class UiComboboxContent {}

@Directive({
  selector: '[uiPopoverContent]',
  hostDirectives: [{ directive: PopoverPositioner, inputs: POSITIONER_INPUTS }],
  providers: [provideDefaultInputs(PopoverPositioner, DEFAULTS)],
})
class UiPopoverContent {}

@Directive({
  selector: '[uiMenuContent]',
  hostDirectives: [{ directive: MenuPositioner, inputs: POSITIONER_INPUTS }],
  providers: [provideDefaultInputs(MenuPositioner, DEFAULTS)],
})
class UiMenuContent {}

@Directive({
  selector: '[uiTooltipContent]',
  hostDirectives: [{ directive: TooltipPositioner, inputs: POSITIONER_INPUTS }],
  providers: [provideDefaultInputs(TooltipPositioner, DEFAULTS)],
})
class UiTooltipContent {}

@Directive({
  selector: '[uiNavigationMenuPositioner]',
  hostDirectives: [{ directive: NavigationMenuPositioner, inputs: POSITIONER_INPUTS }],
  providers: [provideDefaultInputs(NavigationMenuPositioner, DEFAULTS)],
})
class UiNavigationMenuPositioner {}

@Directive({
  selector: '[uiTooltipProvider]',
  hostDirectives: [{ directive: TooltipProvider, inputs: ['delay'] }],
  providers: [provideDefaultInputs(TooltipProvider, { delay: 0 })],
})
class UiTooltipProvider {}

@Directive({
  selector: '[uiSlider]',
  hostDirectives: [{ directive: SliderRoot, inputs: ['defaultValue', 'thumbAlignment'] }],
  providers: [provideDefaultInputs(SliderRoot, { thumbAlignment: 'edge' })],
})
class UiSlider {}

@Directive({
  selector: '[uiCommand]',
  hostDirectives: [
    { directive: AutocompleteRoot, inputs: ['items', 'open', 'inline', 'autoHighlight'] },
  ],
  providers: [
    provideDefaultInputs(AutocompleteRoot, { inline: true, open: true, autoHighlight: 'always' }),
  ],
})
class UiCommand {}

@Directive({
  selector: '[uiSidebarProvider]',
  hostDirectives: [{ directive: CollapsibleRoot, inputs: ['open', 'defaultOpen'] }],
  providers: [provideDefaultInputs(CollapsibleRoot, { defaultOpen: true })],
})
class UiSidebarProvider {}

// The manager the wrapping toast provider below defaults to.
const defaultToastManager = createToastManager()

@Directive({
  selector: '[uiToaster]',
  hostDirectives: [{ directive: ToastProvider, inputs: ['toastManager', 'timeout', 'limit'] }],
  providers: [
    provideDefaultInputs(ToastProvider, {
      toastManager: defaultToastManager,
      timeout: 50,
      limit: 1,
    }),
  ],
})
class UiToaster {}

// Each host renders the part open, once for each of `renderedIds`: `wrapped` (the wrapper, nothing
// bound), `bound` (the wrapper with `sideOffset` 3 and `align` `start` bound) and `plain` (the
// Base UI part alone). One at a time: a tooltip closes the others.
type Id = 'wrapped' | 'bound' | 'plain'
let renderedIds: readonly Id[] = []

@Component({
  imports: [Select, UiSelectContent],
  template: `
    <div style="padding: 200px">
      @for (id of ids; track id) {
        <ng-container hamurSelectRoot [defaultOpen]="true" [modal]="false">
          <button hamurSelectTrigger data-testid="anchor"><span hamurSelectValue></span></button>
          <ng-template hamurSelectPortal>
            @if (id === 'wrapped') {
              <div uiSelectContent data-testid="wrapped" [alignItemWithTrigger]="false">
                <div hamurSelectPopup>wrapped</div>
              </div>
            } @else if (id === 'bound') {
              <div
                uiSelectContent
                data-testid="bound"
                [alignItemWithTrigger]="false"
                [sideOffset]="3"
                align="start"
              >
                <div hamurSelectPopup>bound</div>
              </div>
            } @else {
              <div hamurSelectPositioner data-testid="plain" [alignItemWithTrigger]="false">
                <div hamurSelectPopup>plain</div>
              </div>
            }
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
class SelectHost {
  ids = renderedIds
}

@Component({
  imports: [Combobox, UiComboboxContent],
  template: `
    <div style="padding: 200px">
      @for (id of ids; track id) {
        <ng-container hamurComboboxRoot [defaultOpen]="true" [modal]="false">
          <input hamurComboboxInput data-testid="anchor" />
          <ng-template hamurComboboxPortal>
            @if (id === 'wrapped') {
              <div uiComboboxContent data-testid="wrapped">
                <div hamurComboboxPopup>wrapped</div>
              </div>
            } @else if (id === 'bound') {
              <div uiComboboxContent data-testid="bound" [sideOffset]="3" align="start">
                <div hamurComboboxPopup>bound</div>
              </div>
            } @else {
              <div hamurComboboxPositioner data-testid="plain">
                <div hamurComboboxPopup>plain</div>
              </div>
            }
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
class ComboboxHost {
  ids = renderedIds
}

@Component({
  imports: [Popover, UiPopoverContent],
  template: `
    <div style="padding: 200px">
      @for (id of ids; track id) {
        <ng-container hamurPopoverRoot [defaultOpen]="true">
          <button hamurPopoverTrigger data-testid="anchor">Open</button>
          <ng-template hamurPopoverPortal>
            @if (id === 'wrapped') {
              <div uiPopoverContent data-testid="wrapped"><div hamurPopoverPopup>wrapped</div></div>
            } @else if (id === 'bound') {
              <div uiPopoverContent data-testid="bound" [sideOffset]="3" align="start">
                <div hamurPopoverPopup>bound</div>
              </div>
            } @else {
              <div hamurPopoverPositioner data-testid="plain">
                <div hamurPopoverPopup>plain</div>
              </div>
            }
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
class PopoverHost {
  ids = renderedIds
}

@Component({
  imports: [Menu, UiMenuContent],
  template: `
    <div style="padding: 200px">
      @for (id of ids; track id) {
        <ng-container hamurMenuRoot [defaultOpen]="true" [modal]="false">
          <button hamurMenuTrigger data-testid="anchor">Open</button>
          <ng-template hamurMenuPortal>
            @if (id === 'wrapped') {
              <div uiMenuContent data-testid="wrapped"><div hamurMenuPopup>wrapped</div></div>
            } @else if (id === 'bound') {
              <div uiMenuContent data-testid="bound" [sideOffset]="3" align="start">
                <div hamurMenuPopup>bound</div>
              </div>
            } @else {
              <div hamurMenuPositioner data-testid="plain"><div hamurMenuPopup>plain</div></div>
            }
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
class MenuHost {
  ids = renderedIds
}

@Component({
  imports: [Tooltip, UiTooltipContent],
  template: `
    <div style="padding: 200px">
      @for (id of ids; track id) {
        <ng-container hamurTooltipRoot [defaultOpen]="true">
          <button type="button" hamurTooltipTrigger data-testid="anchor">Open</button>
          <ng-template hamurTooltipPortal>
            @if (id === 'wrapped') {
              <div uiTooltipContent data-testid="wrapped"><div hamurTooltipPopup>wrapped</div></div>
            } @else if (id === 'bound') {
              <div uiTooltipContent data-testid="bound" [sideOffset]="3" align="start">
                <div hamurTooltipPopup>bound</div>
              </div>
            } @else {
              <div hamurTooltipPositioner data-testid="plain">
                <div hamurTooltipPopup>plain</div>
              </div>
            }
          </ng-template>
        </ng-container>
      }
    </div>
  `,
})
class TooltipHost {
  ids = renderedIds
}

@Component({
  imports: [NavigationMenu, UiNavigationMenuPositioner],
  template: `
    <div style="padding: 200px">
      @for (id of ids; track id) {
        <nav hamurNavigationMenuRoot [delay]="0">
          <ul hamurNavigationMenuList>
            <li hamurNavigationMenuItem value="one">
              <button hamurNavigationMenuTrigger data-testid="anchor">One</button>
              <div hamurNavigationMenuContent>Content</div>
            </li>
          </ul>
          <ng-template hamurNavigationMenuPortal>
            @if (id === 'wrapped') {
              <div uiNavigationMenuPositioner data-testid="wrapped">
                <div hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></div>
              </div>
            } @else if (id === 'bound') {
              <div uiNavigationMenuPositioner data-testid="bound" [sideOffset]="3" align="start">
                <div hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></div>
              </div>
            } @else {
              <div hamurNavigationMenuPositioner data-testid="plain">
                <div hamurNavigationMenuPopup><div hamurNavigationMenuViewport></div></div>
              </div>
            }
          </ng-template>
        </nav>
      }
    </div>
  `,
})
class NavigationMenuHost {
  ids = renderedIds
}

/** The gap between the anchor and the positioner on the positioner's side, in px. */
function sideDistance(positioner: HTMLElement, anchor: HTMLElement) {
  if (isJSDOM) {
    // Every rect is empty and the transform is not laid out: the translation is the offset (the
    // navigation menu's positioner writes it as `top`).
    if (!positioner.style.transform) {
      return Math.abs(parseFloat(positioner.style.top))
    }
    // A zero y is left out by the serialization: `translate(0px)`.
    const match = /translate\((-?[\d.]+)px(?:, (-?[\d.]+)px)?\)/.exec(positioner.style.transform)
    expect(match).not.toBeNull()
    return Math.abs(Number(match![2] ?? 0))
  }
  const a = anchor.getBoundingClientRect()
  const p = positioner.getBoundingClientRect()
  const side = positioner.getAttribute('data-side')
  const gap = {
    top: a.top - p.bottom,
    bottom: p.top - a.bottom,
    left: a.left - p.right,
    right: p.left - a.right,
  }[side as 'top' | 'bottom' | 'left' | 'right']
  expect(gap).toBeTypeOf('number')
  return Math.round(gap)
}

async function renderPositioner(host: Type<unknown>, id: Id, clickToOpen = false) {
  renderedIds = [id]
  const { user } = await render(host)
  if (clickToOpen) {
    // A navigation menu has no `defaultOpen`; its trigger opens it.
    await user.click(screen.getByTestId('anchor'))
  }
  await waitFor(() => expect(screen.getByTestId(id)).toHaveAttribute('data-align'))
  await waitFor(() =>
    expect(screen.getByTestId(id).style.transform || screen.getByTestId(id).style.top).not.toBe(''),
  )
  return screen.getByTestId(id)
}

describe('provideDefaultInputs', () => {
  describe.each([
    { name: 'Select.Positioner', host: SelectHost },
    { name: 'Combobox.Positioner', host: ComboboxHost },
    { name: 'Popover.Positioner', host: PopoverHost },
    { name: 'Menu.Positioner', host: MenuHost },
    { name: 'Tooltip.Positioner', host: TooltipHost },
    { name: 'NavigationMenu.Positioner', host: NavigationMenuHost, clickToOpen: true },
  ])('$name', ({ host, clickToOpen }) => {
    it('applies the defaults the wrapping directive provides', async () => {
      const wrapped = await renderPositioner(host, 'wrapped', clickToOpen)
      expect(wrapped).toHaveAttribute('data-align', 'end')
      expect(sideDistance(wrapped, screen.getByTestId('anchor'))).toBe(7)
    })

    it('lets an input bound on the wrapper win over the defaults', async () => {
      const bound = await renderPositioner(host, 'bound', clickToOpen)
      expect(bound).toHaveAttribute('data-align', 'start')
      expect(sideDistance(bound, screen.getByTestId('anchor'))).toBe(3)
    })

    it("keeps Base UI's defaults without a wrapper", async () => {
      const plain = await renderPositioner(host, 'plain', clickToOpen)
      expect(plain).toHaveAttribute('data-align', 'center')
      expect(sideDistance(plain, screen.getByTestId('anchor'))).toBe(0)
    })
  })

  describe('scope', () => {
    @Component({
      imports: [Popover, UiPopoverContent],
      template: `
        <div style="padding: 200px">
          <ng-container hamurPopoverRoot [defaultOpen]="true">
            <button hamurPopoverTrigger>Open</button>
            <ng-template hamurPopoverPortal>
              <div uiPopoverContent data-testid="wrapped">
                <div hamurPopoverPopup>
                  <ng-container hamurPopoverRoot>
                    <button hamurPopoverTrigger data-testid="nested-anchor">Open nested</button>
                    <ng-template hamurPopoverPortal>
                      <div hamurPopoverPositioner data-testid="nested">
                        <div hamurPopoverPopup>nested</div>
                      </div>
                    </ng-template>
                  </ng-container>
                </div>
              </div>
            </ng-template>
          </ng-container>
        </div>
      `,
    })
    class Host {}

    it('gives the defaults only to the part on the wrapper element', async () => {
      const { user } = await render(Host)
      await user.click(await screen.findByRole('button', { name: 'Open nested' }))
      await waitFor(() => expect(screen.getByTestId('nested')).toHaveAttribute('data-align'))
      await waitFor(() => expect(screen.getByTestId('nested').style.transform).not.toBe(''))
      expect(screen.getByTestId('wrapped')).toHaveAttribute('data-align', 'end')
      expect(screen.getByTestId('nested')).toHaveAttribute('data-align', 'center')
      expect(sideDistance(screen.getByTestId('nested'), screen.getByTestId('nested-anchor'))).toBe(
        0,
      )
    })
  })

  describe('Tooltip.Provider', () => {
    @Component({
      imports: [Tooltip, UiTooltipProvider],
      template: `
        @if (variant === 'wrapped') {
          <ng-container uiTooltipProvider>
            <ng-container hamurTooltipRoot>
              <button type="button" hamurTooltipTrigger>Wrapped</button>
              <ng-template hamurTooltipPortal>
                <div hamurTooltipPositioner>
                  <div hamurTooltipPopup data-testid="popup">Tip</div>
                </div>
              </ng-template>
            </ng-container>
          </ng-container>
        } @else if (variant === 'bound') {
          <ng-container uiTooltipProvider [delay]="5000">
            <ng-container hamurTooltipRoot>
              <button type="button" hamurTooltipTrigger>Bound</button>
              <ng-template hamurTooltipPortal>
                <div hamurTooltipPositioner>
                  <div hamurTooltipPopup data-testid="popup">Tip</div>
                </div>
              </ng-template>
            </ng-container>
          </ng-container>
        } @else {
          <ng-container hamurTooltipProvider>
            <ng-container hamurTooltipRoot>
              <button type="button" hamurTooltipTrigger>Plain</button>
              <ng-template hamurTooltipPortal>
                <div hamurTooltipPositioner>
                  <div hamurTooltipPopup data-testid="popup">Tip</div>
                </div>
              </ng-template>
            </ng-container>
          </ng-container>
        }
      `,
    })
    class Host {
      variant = providerVariant
    }

    let providerVariant: Id = 'wrapped'

    /** Hovers the trigger and waits 100 ms, less than Base UI's 600 ms open delay. */
    async function hoverBriefly(name: string) {
      const { user } = await render(Host)
      await user.hover(screen.getByRole('button', { name }))
      await new Promise((resolve) => setTimeout(resolve, 100))
      await waitFor(() => expect(screen.getByRole('button', { name })).toBeInTheDocument())
    }

    it('opens without a delay under the default the wrapping directive provides', async () => {
      providerVariant = 'wrapped'
      await hoverBriefly('Wrapped')
      expect(screen.queryByTestId('popup')).toBeInTheDocument()
    })

    it('lets a delay bound on the wrapper win over the default', async () => {
      providerVariant = 'bound'
      await hoverBriefly('Bound')
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
    })

    it("keeps Base UI's delay without a wrapper", async () => {
      providerVariant = 'plain'
      await hoverBriefly('Plain')
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
    })
  })

  describe('Slider.Root', () => {
    @Component({
      imports: [Slider, UiSlider],
      template: `
        <div uiSlider [defaultValue]="30">
          <div hamurSliderControl data-testid="wrapped-control">
            <div hamurSliderThumb data-testid="wrapped"></div>
          </div>
        </div>
        <div uiSlider [defaultValue]="30" thumbAlignment="center">
          <div hamurSliderControl data-testid="bound-control">
            <div hamurSliderThumb data-testid="bound"></div>
          </div>
        </div>
        <div hamurSliderRoot [defaultValue]="30">
          <div hamurSliderControl data-testid="plain-control">
            <div hamurSliderThumb data-testid="plain"></div>
          </div>
        </div>
      `,
    })
    class Host {}

    it('applies the thumbAlignment the wrapping directive provides', async () => {
      await render(Host)
      // An inset (`edge`) thumb is placed by measuring the control, not at its value's percent.
      expect(screen.getByTestId('wrapped').style.insetInlineStart).toBe('var(--position)')
    })

    it('lets a thumbAlignment bound on the wrapper win over the default', async () => {
      await render(Host)
      expect(screen.getByTestId('bound').style.insetInlineStart).toBe('30%')
    })

    it("keeps Base UI's center alignment without a wrapper", async () => {
      await render(Host)
      expect(screen.getByTestId('plain').style.insetInlineStart).toBe('30%')
    })
  })

  describe('Autocomplete.Root', () => {
    const LIST = `
      <input hamurAutocompleteInput data-testid="input" />
      <div hamurAutocompleteList>
        <ng-template hamurAutocompleteCollection let-item>
          <div hamurAutocompleteItem [value]="item" [attr.data-testid]="item">{{ item }}</div>
        </ng-template>
      </div>
    `

    // `wrapped` binds nothing; `inline-bound` and `open-bound` bind one of the two inputs that
    // each expand the list, so the other default alone keeps it expanded; `bound` binds all three.
    type Variant = Id | 'inline-bound' | 'open-bound'
    let autocompleteVariant: Variant = 'wrapped'

    @Component({
      imports: [Autocomplete, UiCommand],
      template: `
        @if (variant === 'wrapped') {
          <ng-container uiCommand [items]="items">${LIST}</ng-container>
        } @else if (variant === 'inline-bound') {
          <ng-container uiCommand [items]="items" [inline]="false">${LIST}</ng-container>
        } @else if (variant === 'open-bound') {
          <ng-container uiCommand [items]="items" [open]="false">${LIST}</ng-container>
        } @else if (variant === 'bound') {
          <ng-container
            uiCommand
            [items]="items"
            [inline]="false"
            [open]="false"
            [autoHighlight]="false"
          >
            ${LIST}
          </ng-container>
        } @else {
          <ng-container hamurAutocompleteRoot [items]="items">${LIST}</ng-container>
        }
      `,
    })
    class Host {
      variant = autocompleteVariant
      items = ['apple', 'banana']
    }

    async function renderVariant(variant: Variant) {
      autocompleteVariant = variant
      await render(Host)
      await flush()
      return screen.getByTestId('input')
    }

    it('expands the list and highlights an item under the defaults the wrapper provides', async () => {
      const input = await renderVariant('wrapped')
      await waitFor(() => expect(screen.getByTestId('apple')).toHaveAttribute('data-highlighted'))
      expect(input).toHaveAttribute('aria-expanded', 'true')
    })

    it.each([
      { name: 'open, with inline bound false', variant: 'inline-bound' as const },
      { name: 'inline, with open bound false', variant: 'open-bound' as const },
    ])('keeps the list expanded by the default $name', async ({ variant }) => {
      const input = await renderVariant(variant)
      expect(input).toHaveAttribute('aria-expanded', 'true')
    })

    it('lets inline, open and autoHighlight bound on the wrapper win over the defaults', async () => {
      const input = await renderVariant('bound')
      expect(input).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('apple')).not.toHaveAttribute('data-highlighted')
    })

    it("keeps Base UI's collapsed, unhighlighted defaults without a wrapper", async () => {
      const input = await renderVariant('plain')
      expect(input).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByTestId('apple')).not.toHaveAttribute('data-highlighted')
    })
  })

  describe('Toast.Provider', () => {
    @Component({
      selector: 'default-inputs-toast-list',
      imports: [Toast],
      template: `
        @for (toast of manager.toasts(); track toast.id) {
          <div hamurToastRoot [toast]="toast" data-testid="toast"></div>
        }
      `,
    })
    class List {
      manager = injectToastManager()
    }

    @Component({
      imports: [UiToaster, Toast, List],
      template: `
        @if (variant === 'wrapped') {
          <ng-container uiToaster
            ><div hamurToastViewport><default-inputs-toast-list /></div
          ></ng-container>
        } @else if (variant === 'bound') {
          <ng-container uiToaster [toastManager]="other" [timeout]="0" [limit]="3">
            <div hamurToastViewport><default-inputs-toast-list /></div>
          </ng-container>
        } @else {
          <ng-container hamurToastProvider [toastManager]="other">
            <div hamurToastViewport><default-inputs-toast-list /></div>
          </ng-container>
        }
      `,
    })
    class Host {
      variant = toastVariant
      other = otherToastManager
    }

    let toastVariant: Id = 'wrapped'
    let otherToastManager: ToastManager = createToastManager()

    /** Renders the variant and adds two toasts through `manager`. */
    async function addTwo(variant: Id, manager: ToastManager) {
      toastVariant = variant
      otherToastManager = createToastManager()
      await render(Host)
      const target = manager === defaultToastManager ? manager : otherToastManager
      target.add({ id: `${variant}-first`, title: 'First' })
      target.add({ id: `${variant}-second`, title: 'Second' })
      await waitFor(() => expect(screen.getAllByTestId('toast')).toHaveLength(2))
      return target
    }

    it('takes the toastManager, limit and timeout the wrapping directive provides', async () => {
      await addTwo('wrapped', defaultToastManager)
      const [newest, oldest] = screen.getAllByTestId('toast')
      expect(newest).not.toHaveAttribute('data-limited')
      expect(oldest).toHaveAttribute('data-limited')
      // The 50 ms default timeout closes them, well before Base UI's 5 s.
      await waitFor(() => expect(screen.queryAllByTestId('toast')).toHaveLength(0))
    })

    it('lets a toastManager, limit and timeout bound on the wrapper win over the defaults', async () => {
      await addTwo('bound', otherToastManager)
      defaultToastManager.add({ id: 'ignored', title: 'Ignored' })
      await new Promise((resolve) => setTimeout(resolve, 200))
      const toasts = screen.getAllByTestId('toast')
      expect(toasts).toHaveLength(2)
      expect(toasts[1]).not.toHaveAttribute('data-limited')
      defaultToastManager.close()
    })

    it("keeps Base UI's limit and timeout without a wrapper", async () => {
      const manager = await addTwo('plain', otherToastManager)
      await new Promise((resolve) => setTimeout(resolve, 200))
      const toasts = screen.getAllByTestId('toast')
      expect(toasts).toHaveLength(2)
      expect(toasts[1]).not.toHaveAttribute('data-limited')
      manager.close()
    })
  })

  describe('Collapsible.Root', () => {
    @Component({
      imports: [CollapsibleRoot, CollapsibleTrigger, UiSidebarProvider],
      template: `
        <div uiSidebarProvider data-testid="wrapped">
          <button hamurCollapsibleTrigger data-testid="wrapped-trigger"></button>
        </div>
        <div uiSidebarProvider [defaultOpen]="false" data-testid="bound"></div>
        <div uiSidebarProvider defaultOpen="false" data-testid="static"></div>
        <div hamurCollapsibleRoot data-testid="plain"></div>
      `,
    })
    class Host {}

    it('starts open under the defaultOpen the wrapping directive provides, and stays uncontrolled', async () => {
      const { user } = await render(Host)
      expect(screen.getByTestId('wrapped')).toHaveAttribute('data-open')
      await user.click(screen.getByTestId('wrapped-trigger'))
      expect(screen.getByTestId('wrapped')).toHaveAttribute('data-closed')
    })

    it('lets a defaultOpen bound or written on the wrapper win over the default', async () => {
      await render(Host)
      expect(screen.getByTestId('bound')).toHaveAttribute('data-closed')
      expect(screen.getByTestId('static')).toHaveAttribute('data-closed')
    })

    it("keeps Base UI's closed default without a wrapper", async () => {
      await render(Host)
      expect(screen.getByTestId('plain')).toHaveAttribute('data-closed')
    })
  })
})
