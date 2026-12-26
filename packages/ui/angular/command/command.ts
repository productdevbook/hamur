import {
  Component,
  Directive,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChild,
  input,
} from '@angular/core'
import { NgTemplateOutlet } from '@angular/common'
import {
  AutocompleteRoot as AutocompleteRootPrimitive,
  ComboboxCollection as AutocompleteCollectionPrimitive,
  ComboboxEmpty as AutocompleteEmptyPrimitive,
  ComboboxGroup as AutocompleteGroupPrimitive,
  ComboboxGroupLabel as AutocompleteGroupLabelPrimitive,
  ComboboxInput as AutocompleteInputPrimitive,
  ComboboxItem as AutocompleteItemPrimitive,
  ComboboxList as AutocompleteListPrimitive,
  ComboboxSeparator as AutocompleteSeparatorPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/autocomplete'
import {
  DialogPortal as DialogPortalPrimitive,
  DialogRoot as DialogRootPrimitive,
} from '@hamur/ui-angular/dialog'
import {
  commandClassName,
  commandDialogContentClassName,
  commandDialogHeaderClassName,
  commandEmptyClassName,
  commandGroupClassName,
  commandGroupHeadingClassName,
  commandInputClassName,
  commandInputGroupClassName,
  commandInputIconClassName,
  commandInputWrapperClassName,
  commandItemClassName,
  commandItemIconClassName,
  commandListClassName,
  commandSeparatorClassName,
  commandShortcutClassName,
} from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from '../dialog/dialog.ts'
import { InputGroup, InputGroupAddon } from '../input-group/input-group.ts'

// shadcn's names over Base UI's Autocomplete with its list inline (`inline` and `open`), in place
// of cmdk. Filtering and the keyboard are the Autocomplete's: pass the items to `Command` and
// render them with an `<ng-template let-group>` in `CommandList`, React's function child (a
// group's items with `@for` over `group.items`). `autoHighlight="always"` keeps an item
// highlighted, as cmdk keeps one selected.

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiCommand [items]="groups">`: the Base UI Autocomplete root and the element React renders
 * inside it, which are one element here (the root renders none). `inline`, `open` and
 * `autoHighlight` default to `true`, `true` and `'always'` (`provideDefaultInputs`); a bound input
 * wins.
 */
@Directive({
  selector: '[uiCommand]',
  hostDirectives: [
    {
      directive: AutocompleteRootPrimitive,
      inputs: [
        'name',
        'form',
        'id',
        'required',
        'readOnly',
        'disabled',
        'value',
        'defaultValue',
        'mode',
        'open',
        'defaultOpen',
        'openOnInputClick',
        'autoHighlight',
        'keepHighlight',
        'highlightItemOnHover',
        'loopFocus',
        'actionsRef',
        'inputRef',
        'grid',
        'items',
        'filteredItems',
        'filter',
        'itemToStringValue',
        'virtualized',
        'inline',
        'modal',
        'limit',
        'locale',
        'submitOnItemClick',
        'isItemDisabled',
      ],
      outputs: ['valueChange', 'openChange', 'openChangeComplete', 'itemHighlighted'],
    },
  ],
  providers: [
    provideDefaultInputs(AutocompleteRootPrimitive, {
      inline: true,
      open: true,
      autoHighlight: 'always',
    }),
  ],
  host: { 'data-slot': 'command', '[class]': 'computedClass()' },
})
class Command {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(commandClassName, this.userClass()))
}

/**
 * `<div uiCommandDialog [open]="open" (openChange)="…">`: the Base UI dialog root, with the
 * visually hidden header (`title` and `description`) and, in the Base UI portal, the overlay and a
 * `DialogContent` without its close button (`showCloseButton`) around the content, where `class`
 * goes. The host has no box. The content is projected into the portal, so it is created with the
 * dialog closed too, as a kept-mounted popup's.
 */
@Component({
  selector: '[uiCommandDialog]',
  imports: [
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogOverlay,
    DialogPortalPrimitive,
    DialogTitle,
  ],
  hostDirectives: [
    {
      directive: DialogRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'disablePointerDismissal',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
      ],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
  host: { style: 'display: contents' },
  template: `
    <div uiDialogHeader [class]="headerClassName">
      <h2 uiDialogTitle>{{ title() }}</h2>
      <p uiDialogDescription>{{ description() }}</p>
    </div>
    <ng-template hamurDialogPortal [attrs]="portalAttrs">
      <div uiDialogOverlay></div>
      <div uiDialogContent [showCloseButton]="showCloseButton()" [class]="contentClass()">
        <ng-content />
      </div>
    </ng-template>
  `,
})
class CommandDialog {
  readonly title = input('Command Palette')
  readonly description = input('Search for a command to run...')
  readonly showCloseButton = input(false, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly headerClassName = commandDialogHeaderClassName
  protected readonly portalAttrs = { 'data-slot': 'dialog-portal' }
  protected readonly contentClass = computed(() =>
    cn(commandDialogContentClassName, this.userClass()),
  )
}

/**
 * `<div uiCommandInput placeholder="Search...">`: the wrapper `div` (the host), the Input Group
 * and in it the Base UI input, then an addon with lucide's search icon. `class`, `placeholder`
 * and `disabled` go to the input, as React's props do; other attributes stay on the wrapper.
 */
@Component({
  selector: '[uiCommandInput]',
  imports: [AutocompleteInputPrimitive, InputGroup, InputGroupAddon],
  host: { 'data-slot': 'command-input-wrapper', '[class]': 'wrapperClassName' },
  template: `
    <div uiInputGroup [class]="inputGroupClassName">
      <input
        hamurAutocompleteInput
        data-slot="command-input"
        [class]="computedClass()"
        [disabled]="disabled()"
        [attr.placeholder]="placeholder()"
      />
      <div uiInputGroupAddon>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          [attr.class]="iconClassName"
        >
          <path d="m21 21-4.34-4.34" />
          <circle cx="11" cy="11" r="8" />
        </svg>
      </div>
    </div>
  `,
})
class CommandInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly placeholder = input<string | undefined>(undefined)
  readonly disabled = input(false, { transform: booleanAttribute })

  protected readonly wrapperClassName = commandInputWrapperClassName
  protected readonly inputGroupClassName = commandInputGroupClassName
  protected readonly iconClassName = commandInputIconClassName
  protected readonly computedClass = computed(() => cn(commandInputClassName, this.userClass()))
}

/** What `CommandList`'s template gets for each item (or group) the list shows. */
interface CommandListContext {
  $implicit: any
  index: number
}

/**
 * `<div uiCommandList>`: the Base UI list. Write the items in it, or one
 * `<ng-template let-group>` that renders each filtered item or group, React's function child
 * (rendered through the Base UI collection).
 */
@Component({
  selector: '[uiCommandList]',
  imports: [AutocompleteCollectionPrimitive, NgTemplateOutlet],
  hostDirectives: [
    { directive: AutocompleteListPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'command-list', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    @if (itemTemplate(); as template) {
      <ng-template hamurAutocompleteCollection let-item let-index="index">
        <ng-container
          [ngTemplateOutlet]="template"
          [ngTemplateOutletContext]="{ $implicit: item, index: index }"
        />
      </ng-template>
    }
  `,
})
class CommandList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly itemTemplate = contentChild<TemplateRef<CommandListContext>>(TemplateRef, {
    descendants: false,
  })
  protected readonly computedClass = computed(() => cn(commandListClassName, this.userClass()))
}

@Directive({
  selector: '[uiCommandEmpty]',
  hostDirectives: [{ directive: AutocompleteEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'command-empty', '[class]': 'computedClass()' },
})
class CommandEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(commandEmptyClassName, this.userClass()))
}

/**
 * `<div uiCommandGroup [items]="group.items" [heading]="group.value">`: the Base UI group, with
 * the Base UI group label (`data-slot="command-group-heading"`) when `heading` is set, then the
 * content.
 */
@Component({
  selector: '[uiCommandGroup]',
  imports: [AutocompleteGroupLabelPrimitive],
  hostDirectives: [
    { directive: AutocompleteGroupPrimitive, inputs: ['items', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'command-group', '[class]': 'computedClass()' },
  template: `
    @if (heading() != null) {
      <div
        hamurAutocompleteGroupLabel
        data-slot="command-group-heading"
        [class]="headingClassName"
        [textContent]="heading()"
      ></div>
    }
    <ng-content />
  `,
})
class CommandGroup {
  readonly heading = input<string | number | null | undefined>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly headingClassName = commandGroupHeadingClassName
  protected readonly computedClass = computed(() => cn(commandGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiCommandSeparator]',
  hostDirectives: [
    {
      directive: AutocompleteSeparatorPrimitive,
      inputs: ['orientation', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'command-separator', '[class]': 'computedClass()' },
})
class CommandSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(commandSeparatorClassName, this.userClass()))
}

/** `<div uiCommandItem [value]="item">{{ item }}</div>`: its content, then lucide's check. */
@Component({
  selector: '[uiCommandItem]',
  hostDirectives: [
    {
      directive: AutocompleteItemPrimitive,
      inputs: ['value', 'index', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'command-item', '[class]': 'computedClass()' },
  template: `<ng-content /><svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.class]="iconClassName"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>`,
})
class CommandItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = commandItemIconClassName
  protected readonly computedClass = computed(() => cn(commandItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiCommandShortcut]',
  host: { 'data-slot': 'command-shortcut', '[class]': 'computedClass()' },
})
class CommandShortcut {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(commandShortcutClassName, this.userClass()))
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
