import { Directive, computed, input } from '@angular/core'
import { provideDefaultInputs } from '@hamur/ui-angular/combobox'
import {
  TokenFieldArrow as TokenFieldArrowPrimitive,
  TokenFieldCollection as TokenFieldCollectionPrimitive,
  TokenFieldEmpty as TokenFieldEmptyPrimitive,
  TokenFieldGroup as TokenFieldGroupPrimitive,
  TokenFieldGroupLabel as TokenFieldGroupLabelPrimitive,
  TokenFieldItem as TokenFieldItemPrimitive,
  TokenFieldList as TokenFieldListPrimitive,
  TokenFieldPopup as TokenFieldPopupPrimitive,
  TokenFieldPortal as TokenFieldPortalPrimitive,
  TokenFieldPositioner as TokenFieldPositionerPrimitive,
  TokenFieldRow as TokenFieldRowPrimitive,
  TokenFieldSeparator as TokenFieldSeparatorPrimitive,
  TokenFieldInput as TokenFieldInputPrimitive,
  TokenFieldRoot as TokenFieldRootPrimitive,
} from '@hamur/ui-angular/token-field'
import {
  tokenFieldArrowClassName,
  tokenFieldEmptyClassName,
  tokenFieldGroupLabelClassName,
  tokenFieldInputClassName,
  tokenFieldItemClassName,
  tokenFieldListClassName,
  tokenFieldPopupClassName,
  tokenFieldPositionerClassName,
  tokenFieldRowClassName,
  tokenFieldSeparatorClassName,
} from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiTokenField]',
  hostDirectives: [
    {
      directive: TokenFieldRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'trigger',
        'insertSuffix',
        'itemToToken',
        'tokenize',
        'getTokenProps',
        'getFormValue',
        'onSubmit',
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
        'placeholder',
        'multiline',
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
class TokenField {}

@Directive({
  selector: '[uiTokenFieldInput]',
  hostDirectives: [
    { directive: TokenFieldInputPrimitive, inputs: ['id', 'disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'token-field-input', '[class]': 'computedClass()' },
})
class TokenFieldInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldInputClassName, this.userClass()))
}

@Directive({
  selector: 'ng-template[uiTokenFieldPortal]',
  hostDirectives: [
    {
      directive: TokenFieldPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class TokenFieldPortal {}

@Directive({
  selector: '[uiTokenFieldPositioner]',
  hostDirectives: [
    {
      directive: TokenFieldPositionerPrimitive,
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
  providers: [provideDefaultInputs(TokenFieldPositionerPrimitive, { sideOffset: 4 })],
  host: { 'data-slot': 'token-field-positioner', '[class]': 'computedClass()' },
})
class TokenFieldPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tokenFieldPositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTokenFieldPopup]',
  hostDirectives: [
    {
      directive: TokenFieldPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'token-field-popup', '[class]': 'computedClass()' },
})
class TokenFieldPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldArrow]',
  hostDirectives: [{ directive: TokenFieldArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'token-field-arrow', '[class]': 'computedClass()' },
})
class TokenFieldArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldArrowClassName, this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldList]',
  hostDirectives: [
    { directive: TokenFieldListPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'token-field-list', '[class]': 'computedClass()' },
})
class TokenFieldList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldListClassName, this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldItem]',
  hostDirectives: [
    {
      directive: TokenFieldItemPrimitive,
      inputs: ['value', 'index', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'token-field-item', '[class]': 'computedClass()' },
})
class TokenFieldItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldEmpty]',
  hostDirectives: [{ directive: TokenFieldEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'token-field-empty', '[class]': 'computedClass()' },
})
class TokenFieldEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldGroup]',
  hostDirectives: [
    { directive: TokenFieldGroupPrimitive, inputs: ['items', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'token-field-group', '[class]': 'computedClass()' },
})
class TokenFieldGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldGroupLabel]',
  hostDirectives: [
    { directive: TokenFieldGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'token-field-group-label', '[class]': 'computedClass()' },
})
class TokenFieldGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tokenFieldGroupLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: 'ng-template[uiTokenFieldCollection]',
  hostDirectives: [TokenFieldCollectionPrimitive],
})
class TokenFieldCollection {}

@Directive({
  selector: '[uiTokenFieldRow]',
  hostDirectives: [{ directive: TokenFieldRowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'token-field-row', '[class]': 'computedClass()' },
})
class TokenFieldRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tokenFieldRowClassName, this.userClass()))
}

@Directive({
  selector: '[uiTokenFieldSeparator]',
  hostDirectives: [
    { directive: TokenFieldSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'token-field-separator', '[class]': 'computedClass()' },
})
class TokenFieldSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tokenFieldSeparatorClassName, this.userClass()),
  )
}

export {
  TokenField,
  TokenFieldArrow,
  TokenFieldCollection,
  TokenFieldEmpty,
  TokenFieldGroup,
  TokenFieldGroupLabel,
  TokenFieldInput,
  TokenFieldItem,
  TokenFieldList,
  TokenFieldPopup,
  TokenFieldPortal,
  TokenFieldPositioner,
  TokenFieldRow,
  TokenFieldSeparator,
}
