import { Component, Directive, computed, input } from '@angular/core'
import {
  SpotlightBackdrop as SpotlightBackdropPrimitive,
  SpotlightClose as SpotlightClosePrimitive,
  SpotlightCollection as SpotlightCollectionPrimitive,
  SpotlightDescription as SpotlightDescriptionPrimitive,
  SpotlightEmpty as SpotlightEmptyPrimitive,
  SpotlightGroup as SpotlightGroupPrimitive,
  SpotlightGroupLabel as SpotlightGroupLabelPrimitive,
  SpotlightInput as SpotlightInputPrimitive,
  SpotlightItem as SpotlightItemPrimitive,
  SpotlightList as SpotlightListPrimitive,
  SpotlightPopup as SpotlightPopupPrimitive,
  SpotlightPortal as SpotlightPortalPrimitive,
  SpotlightRoot as SpotlightRootPrimitive,
  SpotlightSeparator as SpotlightSeparatorPrimitive,
  SpotlightStatus as SpotlightStatusPrimitive,
  SpotlightTitle as SpotlightTitlePrimitive,
  SpotlightTrigger as SpotlightTriggerPrimitive,
  SpotlightViewport as SpotlightViewportPrimitive,
} from '@hamur/ui-angular/spotlight'
import type { VariantProps } from 'class-variance-authority'
import {
  spotlightBackdropClassName,
  spotlightCloseClassName,
  spotlightCloseLabelClassName,
  spotlightDescriptionClassName,
  spotlightEmptyClassName,
  spotlightGroupClassName,
  spotlightGroupLabelClassName,
  spotlightInputClassName,
  spotlightItemClassName,
  spotlightListClassName,
  spotlightPopupClassName,
  spotlightSeparatorClassName,
  spotlightStatusClassName,
  spotlightTitleClassName,
  spotlightTriggerClassName,
  spotlightViewportClassName,
} from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part, over `@hamur/ui-angular/spotlight` with every input and
// output passed through.

/** On an `ng-container`, as `Spotlight.Root` has no element: `<ng-container uiSpotlight>`. */
@Directive({
  selector: '[uiSpotlight]',
  hostDirectives: [
    {
      directive: SpotlightRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'actionsRef',
        'triggerId',
        'defaultTriggerId',
        'handle',
        'modal',
        'disablePointerDismissal',
        'items',
        'filteredItems',
        'filter',
        'limit',
        'highlightItemOnHover',
        'loopFocus',
        'virtualized',
        'hotkey',
        'value',
        'defaultValue',
        'itemToStringValue',
        'locale',
      ],
      outputs: ['openChange', 'openChangeComplete', 'itemHighlighted', 'valueChange'],
    },
  ],
})
class Spotlight {}

@Directive({
  selector: '[uiSpotlightTrigger]',
  hostDirectives: [
    {
      directive: SpotlightTriggerPrimitive,
      inputs: ['id', 'disabled', 'nativeButton', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-trigger', '[class]': 'computedClass()' },
})
class SpotlightTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      spotlightTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiSpotlightPortal>`. */
@Directive({
  selector: 'ng-template[uiSpotlightPortal]',
  hostDirectives: [
    {
      directive: SpotlightPortalPrimitive,
      inputs: ['keepMounted', 'container', 'attrs', 'className', 'styleFn'],
    },
  ],
})
class SpotlightPortal {}

@Directive({
  selector: '[uiSpotlightBackdrop]',
  hostDirectives: [
    {
      directive: SpotlightBackdropPrimitive,
      inputs: ['forceRender', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-backdrop', '[class]': 'computedClass()' },
})
class SpotlightBackdrop {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(spotlightBackdropClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSpotlightViewport]',
  hostDirectives: [
    {
      directive: SpotlightViewportPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-viewport', '[class]': 'computedClass()' },
})
class SpotlightViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(spotlightViewportClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSpotlightPopup]',
  hostDirectives: [
    {
      directive: SpotlightPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-popup', '[class]': 'computedClass()' },
})
class SpotlightPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightTitle]',
  hostDirectives: [
    {
      directive: SpotlightTitlePrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-title', '[class]': 'computedClass()' },
})
class SpotlightTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightDescription]',
  hostDirectives: [
    {
      directive: SpotlightDescriptionPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-description', '[class]': 'computedClass()' },
})
class SpotlightDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(spotlightDescriptionClassName, this.userClass()),
  )
}

/** `<button uiSpotlightClose>`: lucide's icon unless it has content. */
@Component({
  selector: '[uiSpotlightClose]',
  hostDirectives: [
    {
      directive: SpotlightClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-close', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" /></svg
      ><span [class]="labelClassName">Close</span>
    </ng-content>
  `,
})
class SpotlightClose {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly labelClassName = spotlightCloseLabelClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      spotlightCloseClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiSpotlightInput]',
  hostDirectives: [
    {
      directive: SpotlightInputPrimitive,
      inputs: ['disabled', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-input', '[class]': 'computedClass()' },
})
class SpotlightInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightInputClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightList]',
  hostDirectives: [
    {
      directive: SpotlightListPrimitive,
      inputs: ['children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-list', '[class]': 'computedClass()' },
})
class SpotlightList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightListClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightGroup]',
  hostDirectives: [
    {
      directive: SpotlightGroupPrimitive,
      inputs: ['items', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-group', '[class]': 'computedClass()' },
})
class SpotlightGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightGroupLabel]',
  hostDirectives: [
    {
      directive: SpotlightGroupLabelPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-group-label', '[class]': 'computedClass()' },
})
class SpotlightGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(spotlightGroupLabelClassName, this.userClass()),
  )
}

/**
 * `<ng-template uiSpotlightCollection let-item>`: the Base UI collection, which renders the template for each
 * filtered item (or each item of the enclosing group). A template has no element, so no `data-slot`.
 */
@Directive({
  selector: 'ng-template[uiSpotlightCollection]',
  hostDirectives: [SpotlightCollectionPrimitive],
})
class SpotlightCollection {}

@Directive({
  selector: '[uiSpotlightItem]',
  hostDirectives: [
    {
      directive: SpotlightItemPrimitive,
      inputs: [
        'value',
        'disabled',
        'nativeButton',
        'closeOnClick',
        'index',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'spotlight-item', '[class]': 'computedClass()' },
})
class SpotlightItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightSeparator]',
  hostDirectives: [
    {
      directive: SpotlightSeparatorPrimitive,
      inputs: ['orientation', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-separator', '[class]': 'computedClass()' },
})
class SpotlightSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(spotlightSeparatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSpotlightEmpty]',
  hostDirectives: [
    {
      directive: SpotlightEmptyPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-empty', '[class]': 'computedClass()' },
})
class SpotlightEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiSpotlightStatus]',
  hostDirectives: [
    {
      directive: SpotlightStatusPrimitive,
      inputs: ['delay', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'spotlight-status', '[class]': 'computedClass()' },
})
class SpotlightStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(spotlightStatusClassName, this.userClass()))
}

export {
  Spotlight,
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightCollection,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightGroup,
  SpotlightGroupLabel,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightSeparator,
  SpotlightStatus,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
}
