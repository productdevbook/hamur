import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel as AccordionPanelPrimitive,
  AccordionRoot as AccordionRootPrimitive,
  AccordionTrigger as AccordionTriggerPrimitive,
} from '@hamur/ui-angular/accordion'
import {
  accordionClassName,
  accordionContentClassName,
  accordionContentInnerClassName,
  accordionHeaderClassName,
  accordionItemClassName,
  accordionTriggerClassName,
  accordionTriggerIconClassName,
  accordionTriggerOpenIconClassName,
} from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAccordion]',
  hostDirectives: [
    {
      directive: AccordionRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'disabled',
        'hiddenUntilFound',
        'keepMounted',
        'loopFocus',
        'multiple',
        'orientation',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'accordion', '[class]': 'computedClass()' },
})
class Accordion {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(accordionClassName, this.userClass()))
}

@Directive({
  selector: '[uiAccordionItem]',
  hostDirectives: [
    {
      directive: AccordionItemPrimitive,
      inputs: ['value', 'disabled', 'className', 'styleFn'],
      outputs: ['openChange'],
    },
  ],
  host: { 'data-slot': 'accordion-item', '[class]': 'computedClass()' },
})
class AccordionItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(accordionItemClassName, this.userClass()))
}

/**
 * `<h3 uiAccordionTrigger>Shipping</h3>`: a directive cannot wrap its host, so the host is the
 * Base UI header React's trigger renders around itself, and the template renders the trigger
 * (`data-slot="accordion-trigger"`, where `class`, `disabled`, `id` and `nativeButton` go) with
 * the content and both lucide chevrons.
 */
@Component({
  selector: '[uiAccordionTrigger]',
  imports: [AccordionTriggerPrimitive],
  hostDirectives: [AccordionHeaderPrimitive],
  host: { '[class]': 'headerClassName' },
  template: `
    <button
      hamurAccordionTrigger
      data-slot="accordion-trigger"
      [disabled]="disabled()"
      [id]="id()"
      [nativeButton]="nativeButton()"
      [class]="computedClass()"
    >
      <ng-content />
      <svg
        data-slot="accordion-trigger-icon"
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
        <path d="m6 9 6 6 6-6" />
      </svg>
      <svg
        data-slot="accordion-trigger-icon"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="openIconClassName"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>
  `,
})
class AccordionTrigger {
  /** The Base UI trigger's inputs. */
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly id = input<string | undefined>(undefined)
  readonly nativeButton = input(true, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly headerClassName = accordionHeaderClassName
  protected readonly iconClassName = accordionTriggerIconClassName
  protected readonly openIconClassName = accordionTriggerOpenIconClassName
  protected readonly computedClass = computed(() => cn(accordionTriggerClassName, this.userClass()))
}

/**
 * `<div uiAccordionContent>`: the Base UI panel with its own classes, and in its template the
 * inner `<div>` that takes `class` around the content, as base-vega's.
 */
@Component({
  selector: '[uiAccordionContent]',
  hostDirectives: [
    {
      directive: AccordionPanelPrimitive,
      inputs: ['hiddenUntilFound', 'keepMounted', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'accordion-content', '[class]': 'panelClassName' },
  template: `<div [class]="computedClass()"><ng-content /></div>`,
})
class AccordionContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly panelClassName = accordionContentClassName
  protected readonly computedClass = computed(() =>
    cn(accordionContentInnerClassName, this.userClass()),
  )
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger }
