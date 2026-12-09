import '@angular/compiler'
import {
  Component,
  createComponent,
  provideZonelessChangeDetection,
  type ApplicationRef,
  type ComponentRef,
} from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { Accordion } from '@hamur/ui-angular/accordion'
import { AlertDialog } from '@hamur/ui-angular/alert-dialog'
import { AutocompleteRoot } from '@hamur/ui-angular/autocomplete'
import {
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from '@hamur/ui-angular/collapsible'
import { Combobox } from '@hamur/ui-angular/combobox'
import { ContextMenuRoot, ContextMenuTrigger } from '@hamur/ui-angular/context-menu'
import { Dialog } from '@hamur/ui-angular/dialog'
import { Drawer } from '@hamur/ui-angular/drawer'
import { Menu } from '@hamur/ui-angular/menu'
import { Popover } from '@hamur/ui-angular/popover'
import { PreviewCard } from '@hamur/ui-angular/preview-card'
import { Select } from '@hamur/ui-angular/select'
import { Switch } from '@hamur/ui-angular/switch'
import { Tooltip } from '@hamur/ui-angular/tooltip'
import { install, type Kind } from './common'

const config = { n: 0 }

/** The fixture's items (and their labels), read when the component is created. */
class Bench {
  items = Array.from({ length: config.n }, (_, i) => i)
  labels = this.items.map((i) => `Item ${i}`)
}

const PARAGRAPHS = `@for (i of items; track i) {
  <p data-bench-item="">Item {{ i }}</p>
}`

@Component({
  selector: 'bench-switches',
  imports: [Switch],
  template: `@for (i of items; track i) {
    <div>
      <span hamurSwitchRoot class="switch"><span hamurSwitchThumb class="thumb"></span></span>
    </div>
  }`,
})
class SwitchesBench extends Bench {}

@Component({
  selector: 'bench-menu',
  imports: [Menu],
  template: `<ng-container hamurMenuRoot>
    <button hamurMenuTrigger data-bench-trigger="">Open</button>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner>
        <div hamurMenuPopup>
          @for (i of items; track i) {
            <div hamurMenuItem>Item {{ i }}</div>
          }
        </div>
      </div>
    </ng-template>
  </ng-container>`,
})
class MenuBench extends Bench {}

@Component({
  selector: 'bench-dialog',
  imports: [Dialog],
  template: `<ng-container hamurDialogRoot>
    <button hamurDialogTrigger data-bench-trigger="">Open</button>
    <ng-template hamurDialogPortal>
      <div hamurDialogPopup>
        <h2 hamurDialogTitle>Title</h2>
        @for (i of items; track i) {
          <p data-bench-item="">Item {{ i }}</p>
        }
      </div>
    </ng-template>
  </ng-container>`,
})
class DialogBench extends Bench {}

@Component({
  selector: 'bench-alert-dialog',
  imports: [AlertDialog],
  template: `<ng-container hamurAlertDialogRoot>
    <button hamurAlertDialogTrigger data-bench-trigger="">Open</button>
    <ng-template hamurAlertDialogPortal>
      <div hamurAlertDialogPopup data-bench-popup="">
        <h2 hamurAlertDialogTitle>Title</h2>
        ${PARAGRAPHS}
      </div>
    </ng-template>
  </ng-container>`,
})
class AlertDialogBench extends Bench {}

@Component({
  selector: 'bench-drawer',
  imports: [Drawer],
  template: `<ng-container hamurDrawerRoot>
    <button hamurDrawerTrigger data-bench-trigger="">Open</button>
    <ng-template hamurDrawerPortal>
      <div hamurDrawerPopup data-bench-popup="">
        <h2 hamurDrawerTitle>Title</h2>
        ${PARAGRAPHS}
      </div>
    </ng-template>
  </ng-container>`,
})
class DrawerBench extends Bench {}

@Component({
  selector: 'bench-popover',
  imports: [Popover],
  template: `<ng-container hamurPopoverRoot>
    <button hamurPopoverTrigger data-bench-trigger="">Open</button>
    <ng-template hamurPopoverPortal>
      <div hamurPopoverPositioner>
        <div hamurPopoverPopup data-bench-popup="">${PARAGRAPHS}</div>
      </div>
    </ng-template>
  </ng-container>`,
})
class PopoverBench extends Bench {}

@Component({
  selector: 'bench-tooltip',
  imports: [Tooltip],
  template: `<ng-container hamurTooltipRoot>
    <button hamurTooltipTrigger data-bench-trigger="" [delay]="0" [closeDelay]="0">Open</button>
    <ng-template hamurTooltipPortal>
      <div hamurTooltipPositioner>
        <div hamurTooltipPopup data-bench-popup="">${PARAGRAPHS}</div>
      </div>
    </ng-template>
  </ng-container>`,
})
class TooltipBench extends Bench {}

@Component({
  selector: 'bench-preview-card',
  imports: [PreviewCard],
  template: `<ng-container hamurPreviewCardRoot>
    <a hamurPreviewCardTrigger data-bench-trigger="" href="#bench" [delay]="0" [closeDelay]="0"
      >Open</a
    >
    <ng-template hamurPreviewCardPortal>
      <div hamurPreviewCardPositioner>
        <div hamurPreviewCardPopup data-bench-popup="">${PARAGRAPHS}</div>
      </div>
    </ng-template>
  </ng-container>`,
})
class PreviewCardBench extends Bench {}

@Component({
  selector: 'bench-context-menu',
  imports: [ContextMenuRoot, ContextMenuTrigger, Menu],
  template: `<ng-container hamurContextMenuRoot>
    <div hamurContextMenuTrigger data-bench-trigger="">Open</div>
    <ng-template hamurMenuPortal>
      <div hamurMenuPositioner>
        <div hamurMenuPopup>
          @for (i of items; track i) {
            <div hamurMenuItem>Item {{ i }}</div>
          }
        </div>
      </div>
    </ng-template>
  </ng-container>`,
})
class ContextMenuBench extends Bench {}

@Component({
  selector: 'bench-select',
  imports: [Select],
  template: `<ng-container hamurSelectRoot>
    <button hamurSelectTrigger data-bench-trigger="">
      <span hamurSelectValue placeholder="Open"></span>
    </button>
    <ng-template hamurSelectPortal>
      <div hamurSelectPositioner>
        <div hamurSelectPopup data-bench-popup="">
          <div hamurSelectList>
            @for (label of labels; track label) {
              <div hamurSelectItem [value]="label">
                <div hamurSelectItemText>{{ label }}</div>
              </div>
            }
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>`,
})
class SelectBench extends Bench {}

@Component({
  selector: 'bench-combobox',
  imports: [Combobox],
  template: `<ng-container hamurComboboxRoot [items]="labels">
    <input hamurComboboxInput />
    <button hamurComboboxTrigger data-bench-trigger="">Open</button>
    <ng-template hamurComboboxPortal>
      <div hamurComboboxPositioner>
        <div hamurComboboxPopup data-bench-popup="">
          <div hamurComboboxList>
            <ng-template hamurComboboxCollection let-label>
              <div hamurComboboxItem [value]="label">{{ label }}</div>
            </ng-template>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>`,
})
class ComboboxBench extends Bench {}

@Component({
  selector: 'bench-autocomplete',
  // `imports: [Autocomplete]` (and `[ContextMenu]` below) is not compiled ahead of time by the
  // Analog plugin: the component is left for JIT and fails at runtime. Their parts are the
  // Combobox (Menu) directives, so the root and that array are imported instead.
  imports: [AutocompleteRoot, Combobox],
  template: `<ng-container hamurAutocompleteRoot [items]="labels">
    <input hamurAutocompleteInput />
    <button hamurAutocompleteTrigger data-bench-trigger="">Open</button>
    <ng-template hamurAutocompletePortal>
      <div hamurAutocompletePositioner>
        <div hamurAutocompletePopup data-bench-popup="">
          <div hamurAutocompleteList>
            <ng-template hamurAutocompleteCollection let-label>
              <div hamurAutocompleteItem [value]="label">{{ label }}</div>
            </ng-template>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>`,
})
class AutocompleteBench extends Bench {}

@Component({
  selector: 'bench-accordion',
  imports: [Accordion],
  template: `<div hamurAccordionRoot>
    <div hamurAccordionItem value="bench">
      <h3 hamurAccordionHeader>
        <button hamurAccordionTrigger data-bench-trigger="">Open</button>
      </h3>
      <div hamurAccordionPanel data-bench-popup="">${PARAGRAPHS}</div>
    </div>
  </div>`,
})
class AccordionBench extends Bench {}

@Component({
  selector: 'bench-collapsible',
  imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
  template: `<div hamurCollapsibleRoot>
    <button hamurCollapsibleTrigger data-bench-trigger="">Open</button>
    <div hamurCollapsiblePanel data-bench-popup="">${PARAGRAPHS}</div>
  </div>`,
})
class CollapsibleBench extends Bench {}

const fixtures: Record<Kind, new () => object> = {
  switches: SwitchesBench,
  menu: MenuBench,
  dialog: DialogBench,
  'alert-dialog': AlertDialogBench,
  drawer: DrawerBench,
  popover: PopoverBench,
  tooltip: TooltipBench,
  'preview-card': PreviewCardBench,
  'context-menu': ContextMenuBench,
  select: SelectBench,
  combobox: ComboboxBench,
  autocomplete: AutocompleteBench,
  accordion: AccordionBench,
  collapsible: CollapsibleBench,
}

let app: ApplicationRef | undefined
let ref: ComponentRef<object> | undefined
let container: HTMLElement | undefined

install({
  name: 'next-angular',
  async mount(kind, n) {
    config.n = n
    container = document.createElement('div')
    document.body.append(container)
    app = await createApplication({ providers: [provideZonelessChangeDetection()] })
    ref = createComponent(fixtures[kind] as any, {
      environmentInjector: app.injector,
      hostElement: container,
    })
    app.attachView(ref.hostView)
    app.tick()
  },
  unmount() {
    ref?.destroy()
    app?.destroy()
    container?.remove()
    ref = undefined
    app = undefined
    container = undefined
  },
})
