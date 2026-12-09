import { Directive, computed, input } from '@angular/core'
import { provideDefaultInputs } from '@hamur/ui-angular/combobox'
import {
  MentionInputArrow as MentionInputArrowPrimitive,
  MentionInputCollection as MentionInputCollectionPrimitive,
  MentionInputEmpty as MentionInputEmptyPrimitive,
  MentionInputGroup as MentionInputGroupPrimitive,
  MentionInputGroupLabel as MentionInputGroupLabelPrimitive,
  MentionInputItem as MentionInputItemPrimitive,
  MentionInputList as MentionInputListPrimitive,
  MentionInputPopup as MentionInputPopupPrimitive,
  MentionInputPortal as MentionInputPortalPrimitive,
  MentionInputPositioner as MentionInputPositionerPrimitive,
  MentionInputRow as MentionInputRowPrimitive,
  MentionInputSeparator as MentionInputSeparatorPrimitive,
  MentionInputInput as MentionInputInputPrimitive,
  MentionInputRoot as MentionInputRootPrimitive,
} from '@hamur/ui-angular/mention-input'
import {
  mentionInputArrowClassName,
  mentionInputEmptyClassName,
  mentionInputGroupLabelClassName,
  mentionInputInputClassName,
  mentionInputItemClassName,
  mentionInputListClassName,
  mentionInputPopupClassName,
  mentionInputPositionerClassName,
  mentionInputRowClassName,
  mentionInputSeparatorClassName,
} from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part, over `@hamur/ui-angular/mention-input` with every
// input and output passed through; the popup parts are the Combobox's, which the Root switches to
// the Mention Input's behaviour. The popup is written as `<ng-template uiMentionInputPortal>` >
// `uiMentionInputPositioner` > `uiMentionInputPopup`.

/** On an `ng-container`, as `MentionInput.Root` has no element: `<ng-container uiMentionInput>`. */
@Directive({
  selector: '[uiMentionInput]',
  hostDirectives: [
    {
      directive: MentionInputRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'trigger',
        'insertSuffix',
        'itemToInsertText',
        'itemToStringValue',
        'items',
        'filteredItems',
        'filter',
        'limit',
        'locale',
        'autoHighlight',
        'keepHighlight',
        'highlightItemOnHover',
        'loopFocus',
        'grid',
        'virtualized',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'id',
        'inputRef',
        'labels',
        'actionsRef',
      ],
      outputs: [
        'valueChange',
        'queryChange',
        'itemInsert',
        'openChange',
        'openChangeComplete',
        'itemHighlighted',
      ],
    },
  ],
})
class MentionInput {}

/** `<textarea uiMentionInputInput>`, or a single-line `<input>`. */
@Directive({
  selector: '[uiMentionInputInput]',
  hostDirectives: [
    { directive: MentionInputInputPrimitive, inputs: ['id', 'disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'mention-input-input', '[class]': 'computedClass()' },
})
class MentionInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputInputClassName, this.userClass()),
  )
}

/** On an `ng-template`: `<ng-template uiMentionInputPortal>`. */
@Directive({
  selector: 'ng-template[uiMentionInputPortal]',
  hostDirectives: [
    {
      directive: MentionInputPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class MentionInputPortal {}

/** React's `sideOffset` 4 is its default (`provideDefaultInputs`); a bound input wins. */
@Directive({
  selector: '[uiMentionInputPositioner]',
  hostDirectives: [
    {
      directive: MentionInputPositionerPrimitive,
      inputs: [
        'anchor',
        'positionMethod',
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'disableAnchorTracking',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  providers: [provideDefaultInputs(MentionInputPositionerPrimitive, { sideOffset: 4 })],
  host: { 'data-slot': 'mention-input-positioner', '[class]': 'computedClass()' },
})
class MentionInputPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputPositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMentionInputPopup]',
  hostDirectives: [
    {
      directive: MentionInputPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'mention-input-popup', '[class]': 'computedClass()' },
})
class MentionInputPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputPopupClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMentionInputArrow]',
  hostDirectives: [{ directive: MentionInputArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'mention-input-arrow', '[class]': 'computedClass()' },
})
class MentionInputArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputArrowClassName, this.userClass()),
  )
}

/** Write the items in it, or one `<ng-template uiMentionInputCollection let-item>` that renders each filtered item. */
@Directive({
  selector: '[uiMentionInputList]',
  hostDirectives: [
    { directive: MentionInputListPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'mention-input-list', '[class]': 'computedClass()' },
})
class MentionInputList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mentionInputListClassName, this.userClass()))
}

@Directive({
  selector: '[uiMentionInputItem]',
  hostDirectives: [
    {
      directive: MentionInputItemPrimitive,
      inputs: ['value', 'index', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'mention-input-item', '[class]': 'computedClass()' },
})
class MentionInputItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mentionInputItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiMentionInputEmpty]',
  hostDirectives: [{ directive: MentionInputEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'mention-input-empty', '[class]': 'computedClass()' },
})
class MentionInputEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputEmptyClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMentionInputGroup]',
  hostDirectives: [
    { directive: MentionInputGroupPrimitive, inputs: ['items', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'mention-input-group', '[class]': 'computedClass()' },
})
class MentionInputGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

@Directive({
  selector: '[uiMentionInputGroupLabel]',
  hostDirectives: [
    { directive: MentionInputGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'mention-input-group-label', '[class]': 'computedClass()' },
})
class MentionInputGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputGroupLabelClassName, this.userClass()),
  )
}

/**
 * `<ng-template uiMentionInputCollection let-item>`: the Base UI collection, which renders the
 * template for each filtered item (or each item of the enclosing group). A template has no element,
 * so no `data-slot`.
 */
@Directive({
  selector: 'ng-template[uiMentionInputCollection]',
  hostDirectives: [MentionInputCollectionPrimitive],
})
class MentionInputCollection {}

@Directive({
  selector: '[uiMentionInputRow]',
  hostDirectives: [{ directive: MentionInputRowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'mention-input-row', '[class]': 'computedClass()' },
})
class MentionInputRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(mentionInputRowClassName, this.userClass()))
}

@Directive({
  selector: '[uiMentionInputSeparator]',
  hostDirectives: [
    { directive: MentionInputSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'mention-input-separator', '[class]': 'computedClass()' },
})
class MentionInputSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(mentionInputSeparatorClassName, this.userClass()),
  )
}

export {
  MentionInput,
  MentionInputArrow,
  MentionInputCollection,
  MentionInputEmpty,
  MentionInputGroup,
  MentionInputGroupLabel,
  MentionInputInput,
  MentionInputItem,
  MentionInputList,
  MentionInputPopup,
  MentionInputPortal,
  MentionInputPositioner,
  MentionInputRow,
  MentionInputSeparator,
}
