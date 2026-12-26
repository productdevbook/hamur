import { Component, Directive, ElementRef, computed, input, viewChild } from '@angular/core'
import {
  FieldDescription as FieldDescriptionPrimitive,
  FieldError as FieldErrorPrimitive,
  FieldItem as FieldItemPrimitive,
  FieldLabel as FieldLabelPrimitive,
  FieldRoot as FieldRootPrimitive,
  FieldValidity as FieldValidityPrimitive,
  unstable_provideOptionalFieldRoot,
} from '@hamur/ui-angular/field'
import {
  FieldsetLegend as FieldsetLegendPrimitive,
  FieldsetRoot as FieldsetRootPrimitive,
} from '@hamur/ui-angular/fieldset'
import type { VariantProps } from 'class-variance-authority'
import {
  fieldContentClassName,
  fieldDescriptionClassName,
  fieldErrorClassName,
  fieldGroupClassName,
  fieldLabelClassName,
  fieldLegendClassName,
  fieldSeparatorClassName,
  fieldSeparatorContentClassName,
  fieldSeparatorLineClassName,
  fieldSetClassName,
  fieldTitleClassName,
  fieldVariants,
  fieldItemClassName,
} from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'
import { Label } from '../label/label.ts'
import { Separator } from '../separator/separator.ts'

type FieldVariants = VariantProps<typeof fieldVariants>
type ClassValue = Parameters<typeof cn>[number]

// base-vega's field is plain elements; here the parts are Base UI's Field and Fieldset, so the
// label, description and error are wired to the control and `data-invalid`/`data-disabled` come
// from the field's state (10 · As built, BN-320).

/** `<fieldset uiFieldSet>`: the Base UI fieldset. */
@Directive({
  selector: '[uiFieldSet]',
  hostDirectives: [
    { directive: FieldsetRootPrimitive, inputs: ['disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'field-set', '[class]': 'computedClass()' },
})
class FieldSet {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldSetClassName, this.userClass()))
}

/** `<div uiFieldLegend variant="label">`: the Base UI legend, which labels the fieldset. */
@Directive({
  selector: '[uiFieldLegend]',
  hostDirectives: [{ directive: FieldsetLegendPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: {
    'data-slot': 'field-legend',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class FieldLegend {
  readonly variant = input<'legend' | 'label'>('legend')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldLegendClassName, this.userClass()))
}

/** `<div uiFieldGroup>`. */
@Directive({
  selector: '[uiFieldGroup]',
  host: { 'data-slot': 'field-group', '[class]': 'computedClass()' },
})
class FieldGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldGroupClassName, this.userClass()))
}

/** `<div uiField orientation="horizontal" [invalid]="true">`: the Base UI field. */
@Directive({
  selector: '[uiField]',
  hostDirectives: [
    {
      directive: FieldRootPrimitive,
      inputs: [
        'name',
        'disabled',
        'invalid',
        'dirty',
        'touched',
        'validate',
        'validationMode',
        'validationDebounceTime',
        'actionsRef',
        'className',
        'styleFn',
      ],
    },
  ],
  host: {
    role: 'group',
    'data-slot': 'field',
    '[attr.data-orientation]': 'orientation()',
    '[class]': 'computedClass()',
  },
})
class Field {
  readonly orientation = input<NonNullable<FieldVariants['orientation']>>('vertical')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(fieldVariants({ orientation: this.orientation() }), this.userClass()),
  )
}

/** `<div uiFieldContent>`. */
@Directive({
  selector: '[uiFieldContent]',
  host: { 'data-slot': 'field-content', '[class]': 'computedClass()' },
})
class FieldContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldContentClassName, this.userClass()))
}

/**
 * `<label uiFieldLabel>`: the Label item with the Base UI field label on it, as React's renders
 * the Label item, so the label classes stay in `label`.
 */
@Directive({
  selector: '[uiFieldLabel]',
  hostDirectives: [
    { directive: FieldLabelPrimitive, inputs: ['id', 'nativeLabel', 'className', 'styleFn'] },
  ],
})
class FieldLabel extends Label {
  protected override readonly slot = 'field-label'
  protected override readonly partClass = fieldLabelClassName
}

/** `<div uiFieldTitle>`: a label for a group of controls, not tied to one. */
@Directive({
  selector: '[uiFieldTitle]',
  host: { 'data-slot': 'field-label', '[class]': 'computedClass()' },
})
class FieldTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldTitleClassName, this.userClass()))
}

/**
 * `<p uiFieldDescription>`: the Base UI description, which describes the control. shadcn's is a
 * `<p>` that may sit in a FieldSet with no Field; a host directive cannot be left out there, so
 * the providers give it an idle field, and it describes nothing.
 */
@Directive({
  selector: '[uiFieldDescription]',
  hostDirectives: [
    { directive: FieldDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  providers: unstable_provideOptionalFieldRoot,
  host: { 'data-slot': 'field-description', '[class]': 'computedClass()' },
})
class FieldDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldDescriptionClassName, this.userClass()))
}

/**
 * `<div uiFieldSeparator>Or</div>`: a Separator item, and the content in a span. A component
 * cannot tell from its inputs whether it has content, so the span is read: without content it is
 * hidden (`display: none`, where React leaves it out) and `data-content` is `false`.
 */
@Component({
  selector: '[uiFieldSeparator]',
  imports: [Separator],
  host: {
    'data-slot': 'field-separator',
    '[attr.data-content]': 'hasContent(content()?.nativeElement)',
    '[class]': 'computedClass()',
  },
  template: `
    <div uiSeparator [class]="lineClassName"></div>
    <span
      #content
      data-slot="field-separator-content"
      [class]="contentClassName"
      [style.display]="hasContent(content) ? null : 'none'"
      ><ng-content
    /></span>
  `,
})
class FieldSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly content = viewChild<ElementRef<HTMLElement>>('content')
  protected readonly lineClassName = fieldSeparatorLineClassName
  protected readonly contentClassName = fieldSeparatorContentClassName
  protected readonly computedClass = computed(() => cn(fieldSeparatorClassName, this.userClass()))

  /** Whether the content span holds an element or text. */
  protected hasContent(span: HTMLElement | undefined) {
    return !!span && (span.children.length > 0 || span.textContent!.trim() !== '')
  }
}

/**
 * `<div uiFieldError>`: Base UI's field error, in the document while the control is invalid (or
 * as `match` says). shadcn's `errors` prop, a form library's error list, belongs to Form (BN-324).
 */
@Directive({
  selector: '[uiFieldError]',
  hostDirectives: [
    { directive: FieldErrorPrimitive, inputs: ['id', 'match', 'className', 'styleFn'] },
  ],
  host: { role: 'alert', 'data-slot': 'field-error', '[class]': 'computedClass()' },
})
class FieldError {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(fieldErrorClassName, this.userClass()))
}

@Directive({
  selector: '[uiFieldItem]',
  hostDirectives: [{ directive: FieldItemPrimitive, inputs: ['disabled', 'className', 'styleFn'] }],
  host: { 'data-slot': 'field-item', '[class]': 'computedClass()' },
})
class FieldItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(fieldItemClassName, this.userClass()))
}

@Directive({ selector: 'ng-template[uiFieldValidity]' })
class FieldValidity extends FieldValidityPrimitive {}

export {
  FieldValidity,
  FieldItem,
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
}
