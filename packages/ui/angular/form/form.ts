import { Directive, ElementRef, computed, inject, input } from '@angular/core'
import {
  FieldControl as FieldControlPrimitive,
  FieldDescription as FieldDescriptionPrimitive,
  FieldError as FieldErrorPrimitive,
  FieldLabel as FieldLabelPrimitive,
  FieldRoot as FieldRootPrimitive,
} from '@hamur/ui-angular/field'
import { FormRoot as FormPrimitive } from '@hamur/ui-angular/form'
import {
  formDescriptionClassName,
  formItemClassName,
  formLabelClassName,
  formMessageClassName,
} from '../../styles/form.ts'
import { cn } from '../../styles/utils.ts'
import { Label } from '../label/label.ts'

type ClassValue = Parameters<typeof cn>[number]

// shadcn's form wraps a form library; here the parts are Base UI's Form and Field, so there is
// none. Validation (`validate`, the constraint attributes) and the server's errors (`Form`'s
// `errors`, by field name) both reach `FormMessage` through the field (10 · As built, BN-324).

/** `<form uiForm [errors]="errors" (formSubmit)="save($event.values)">`: Base UI's form. */
@Directive({
  selector: '[uiForm]',
  hostDirectives: [
    {
      directive: FormPrimitive,
      inputs: ['validationMode', 'errors', 'noValidate', 'actionsRef', 'className', 'styleFn'],
      outputs: ['formSubmit'],
    },
  ],
  host: { 'data-slot': 'form', '[class]': 'computedClass()' },
})
class Form {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

/**
 * `<div uiFormField uiFormItem name="username" [validate]="validate">`: Base UI's field root.
 * shadcn's `render={({ field }) => <FormItem>…</FormItem>}` is React's `render={<FormItem />}`,
 * and here `FormItem` on the same element, so the item is the field's element and its
 * `data-slot` stays `form-field`.
 */
@Directive({
  selector: '[uiFormField]',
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
  host: { 'data-slot': 'form-field' },
})
class FormField {}

/** `<div uiFormItem>`. On a `uiFormField` element, the field's `data-slot` stays. */
@Directive({
  selector: '[uiFormItem]',
  host: { '[attr.data-slot]': 'slot', '[class]': 'computedClass()' },
})
class FormItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly slot =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.getAttribute('data-slot') ??
    'form-item'
  protected readonly computedClass = computed(() => cn(formItemClassName, this.userClass()))
}

/** `<label uiFormLabel>`: the Label item with the Base UI field label on it, as in the field item. */
@Directive({
  selector: '[uiFormLabel]',
  hostDirectives: [
    { directive: FieldLabelPrimitive, inputs: ['id', 'nativeLabel', 'className', 'styleFn'] },
  ],
})
class FormLabel extends Label {
  protected override readonly slot = 'form-label'
  protected override readonly partClass = formLabelClassName
}

/**
 * `<input uiFormControl>`: Base UI's field control. The Input, Textarea, Select, Checkbox and other
 * items are field controls already and need no FormControl.
 */
@Directive({
  selector: '[uiFormControl]',
  hostDirectives: [
    {
      directive: FieldControlPrimitive,
      inputs: [
        'id',
        'name',
        'value',
        'defaultValue',
        'disabled',
        'autoFocus',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'form-control' },
})
class FormControl {}

/** `<p uiFormDescription>`: the Base UI field description, which describes the control. */
@Directive({
  selector: '[uiFormDescription]',
  hostDirectives: [
    { directive: FieldDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'form-description', '[class]': 'computedClass()' },
})
class FormDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(formDescriptionClassName, this.userClass()))
}

/**
 * `<div uiFormMessage>`: Base UI's field error, the validation message or the server's error for
 * the field's name, in the document while the field is invalid.
 */
@Directive({
  selector: '[uiFormMessage]',
  hostDirectives: [
    { directive: FieldErrorPrimitive, inputs: ['id', 'match', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'form-message', '[class]': 'computedClass()' },
})
class FormMessage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(formMessageClassName, this.userClass()))
}

export { Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField }
