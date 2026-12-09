import { Directive, computed, input } from '@angular/core'
import {
  TourArrow as TourArrowPrimitive,
  TourBackdrop as TourBackdropPrimitive,
  TourClose as TourClosePrimitive,
  TourDescription as TourDescriptionPrimitive,
  TourNext as TourNextPrimitive,
  TourPopup as TourPopupPrimitive,
  TourPortal as TourPortalPrimitive,
  TourPositioner as TourPositionerPrimitive,
  TourPrevious as TourPreviousPrimitive,
  TourProgress as TourProgressPrimitive,
  TourRoot as TourRootPrimitive,
  TourSkip as TourSkipPrimitive,
  TourSpotlight as TourSpotlightPrimitive,
  TourTitle as TourTitlePrimitive,
  TourTrigger as TourTriggerPrimitive,
} from '@hamur/ui-angular/tour'
import type { VariantProps } from 'class-variance-authority'
import {
  tourArrowClassName,
  tourBackdropClassName,
  tourButtonClassName,
  tourDescriptionClassName,
  tourPopupClassName,
  tourPositionerClassName,
  tourProgressClassName,
  tourSpotlightClassName,
  tourTitleClassName,
} from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/tour.md, decision 51), over
// `@hamur/ui-angular/tour` with every input and output passed through. Previous, Next, Skip and
// Close take the `buttonVariants` the button item exports.

/**
 * On an `ng-container`, as `Tour.Root` has no element:
 * `<ng-container uiTour [steps]="steps" #tour="hamurTourRoot">`, whose signals `tour.step()`,
 * `tour.index()`, `tour.count()`, `tour.first()`, `tour.last()` and `tour.open()` give the shown step.
 */
@Directive({
  selector: '[uiTour]',
  hostDirectives: [
    {
      directive: TourRootPrimitive,
      inputs: [
        'steps',
        'open',
        'defaultOpen',
        'step',
        'defaultStep',
        'modal',
        'disablePointerDismissal',
        'disableTargetInteraction',
        'keyboardNavigation',
        'describeTarget',
        'spotlightPadding',
        'spotlightRadius',
        'targetTimeout',
        'missingTarget',
        'labels',
        'actionsRef',
        'handle',
      ],
      outputs: ['openChange', 'openChangeComplete', 'stepChange'],
    },
  ],
})
class Tour {}

@Directive({
  selector: '[uiTourTrigger]',
  hostDirectives: [
    {
      directive: TourTriggerPrimitive,
      inputs: ['step', 'handle', 'disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-trigger' },
})
class TourTrigger {}

/** `<ng-template uiTourPortal>` around the backdrop, the spotlight and the positioner. */
@Directive({
  selector: 'ng-template[uiTourPortal]',
  hostDirectives: [
    {
      directive: TourPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class TourPortal {}

/** `<div uiTourBackdrop>`: the dim layer with the hole cut out of it, in the document only for a step that has one. */
@Directive({
  selector: '[uiTourBackdrop]',
  hostDirectives: [
    {
      directive: TourBackdropPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-backdrop', '[class]': 'computedClass()' },
})
class TourBackdrop {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourBackdropClassName, this.userClass()))
}

/** `<div uiTourSpotlight>`: a ring at the hole, in the document only while the shown step has one. */
@Directive({
  selector: '[uiTourSpotlight]',
  hostDirectives: [
    {
      directive: TourSpotlightPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-spotlight', '[class]': 'computedClass()' },
})
class TourSpotlight {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourSpotlightClassName, this.userClass()))
}

/** `<div uiTourPositioner>` around the popup; a step's `side`, `align` and offsets win over the inputs. */
@Directive({
  selector: '[uiTourPositioner]',
  hostDirectives: [
    {
      directive: TourPositionerPrimitive,
      inputs: [
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'positionMethod',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'tour-positioner', '[class]': 'computedClass()' },
})
class TourPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourPositionerClassName, this.userClass()))
}

/** `<div uiTourPopup>`: the dialog, focused on open and on every step change. */
@Directive({
  selector: '[uiTourPopup]',
  hostDirectives: [
    {
      directive: TourPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-popup', '[class]': 'computedClass()' },
})
class TourPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourPopupClassName, this.userClass()))
}

/** `<div uiTourArrow>` inside the popup, in the document only for a step with a target. */
@Directive({
  selector: '[uiTourArrow]',
  hostDirectives: [
    {
      directive: TourArrowPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-arrow', '[class]': 'computedClass()' },
})
class TourArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourArrowClassName, this.userClass()))
}

/** `<h2 uiTourTitle>`: names the popup. */
@Directive({
  selector: '[uiTourTitle]',
  hostDirectives: [
    {
      directive: TourTitlePrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-title', '[class]': 'computedClass()' },
})
class TourTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourTitleClassName, this.userClass()))
}

/** `<p uiTourDescription>`: describes the popup and the target. */
@Directive({
  selector: '[uiTourDescription]',
  hostDirectives: [
    {
      directive: TourDescriptionPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-description', '[class]': 'computedClass()' },
})
class TourDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourDescriptionClassName, this.userClass()))
}

/** `<span uiTourProgress>`: "2 of 5" unless it has content. */
@Directive({
  selector: '[uiTourProgress]',
  hostDirectives: [
    {
      directive: TourProgressPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-progress', '[class]': 'computedClass()' },
})
class TourProgress {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tourProgressClassName, this.userClass()))
}

/** `<button uiTourPrevious>`, the button item's outline variant; on the first step it is `aria-disabled` and stays focusable. */
@Directive({
  selector: '[uiTourPrevious]',
  hostDirectives: [
    {
      directive: TourPreviousPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-previous', '[class]': 'computedClass()' },
})
class TourPrevious {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tourButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTourNext>`, the button item's default variant; its text turns to the finish label on the last step. */
@Directive({
  selector: '[uiTourNext]',
  hostDirectives: [
    {
      directive: TourNextPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-next', '[class]': 'computedClass()' },
})
class TourNext {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tourButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTourSkip>`, the button item's ghost variant: ends the tour. */
@Directive({
  selector: '[uiTourSkip]',
  hostDirectives: [
    {
      directive: TourSkipPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-skip', '[class]': 'computedClass()' },
})
class TourSkip {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tourButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTourClose>`, the button item's ghost variant: closes the tour. */
@Directive({
  selector: '[uiTourClose]',
  hostDirectives: [
    {
      directive: TourClosePrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tour-close', '[class]': 'computedClass()' },
})
class TourClose {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      tourButtonClassName,
      this.userClass(),
    ),
  )
}

export {
  Tour,
  TourArrow,
  TourBackdrop,
  TourClose,
  TourDescription,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
}
