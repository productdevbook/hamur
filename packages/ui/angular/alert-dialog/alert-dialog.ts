import { Directive, computed, input } from '@angular/core'
import {
  AlertDialogBackdrop as AlertDialogBackdropPrimitive,
  AlertDialogClose as AlertDialogClosePrimitive,
  AlertDialogDescription as AlertDialogDescriptionPrimitive,
  AlertDialogPopup as AlertDialogPopupPrimitive,
  AlertDialogPortal as AlertDialogPortalPrimitive,
  AlertDialogRoot as AlertDialogRootPrimitive,
  AlertDialogTitle as AlertDialogTitlePrimitive,
  AlertDialogTrigger as AlertDialogTriggerPrimitive,
} from '@hamur/ui-angular/alert-dialog'
import {
  alertDialogContentClassName,
  alertDialogDescriptionClassName,
  alertDialogFooterClassName,
  alertDialogHeaderClassName,
  alertDialogMediaClassName,
  alertDialogOverlayClassName,
  alertDialogTitleClassName,
} from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'
import { Button, type buttonVariants } from '../button/button.ts'

type ButtonVariants = NonNullable<Parameters<typeof buttonVariants>[0]>
type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `AlertDialog.Root` has no element: `<ng-container uiAlertDialog>`. */
@Directive({
  selector: '[uiAlertDialog]',
  hostDirectives: [
    {
      directive: AlertDialogRootPrimitive,
      inputs: ['open', 'defaultOpen', 'actionsRef', 'handle', 'triggerId', 'defaultTriggerId'],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
})
class AlertDialog {}

@Directive({
  selector: '[uiAlertDialogTrigger]',
  hostDirectives: [
    {
      directive: AlertDialogTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'alert-dialog-trigger' },
})
class AlertDialogTrigger {}

/** On an `ng-template`: `<ng-template uiAlertDialogPortal>`. */
@Directive({
  selector: 'ng-template[uiAlertDialogPortal]',
  hostDirectives: [
    {
      directive: AlertDialogPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class AlertDialogPortal {}

@Directive({
  selector: '[uiAlertDialogOverlay]',
  hostDirectives: [
    { directive: AlertDialogBackdropPrimitive, inputs: ['forceRender', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'alert-dialog-overlay', '[class]': 'computedClass()' },
})
class AlertDialogOverlay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(alertDialogOverlayClassName, this.userClass()),
  )
}

/**
 * `<div uiAlertDialogContent size="sm">`: the Base UI popup, inside the portal and after the
 * overlay the template writes (a directive cannot render them around its host).
 */
@Directive({
  selector: '[uiAlertDialogContent]',
  hostDirectives: [
    {
      directive: AlertDialogPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'alert-dialog-content',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
})
class AlertDialogContent {
  readonly size = input<'default' | 'sm'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(alertDialogContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAlertDialogHeader]',
  host: { 'data-slot': 'alert-dialog-header', '[class]': 'computedClass()' },
})
class AlertDialogHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(alertDialogHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAlertDialogFooter]',
  host: { 'data-slot': 'alert-dialog-footer', '[class]': 'computedClass()' },
})
class AlertDialogFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(alertDialogFooterClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAlertDialogMedia]',
  host: { 'data-slot': 'alert-dialog-media', '[class]': 'computedClass()' },
})
class AlertDialogMedia {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(alertDialogMediaClassName, this.userClass()))
}

@Directive({
  selector: '[uiAlertDialogTitle]',
  hostDirectives: [
    { directive: AlertDialogTitlePrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'alert-dialog-title', '[class]': 'computedClass()' },
})
class AlertDialogTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(alertDialogTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiAlertDialogDescription]',
  hostDirectives: [
    { directive: AlertDialogDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'alert-dialog-description', '[class]': 'computedClass()' },
})
class AlertDialogDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(alertDialogDescriptionClassName, this.userClass()),
  )
}

/** `<button uiAlertDialogAction>`: the Button item with its own `data-slot`, as in React. */
@Directive({ selector: '[uiAlertDialogAction]' })
class AlertDialogAction extends Button {
  protected override readonly slot = 'alert-dialog-action'
}

/**
 * `<button uiAlertDialogCancel>`: the Base UI close on the Button item, `outline` by default, as
 * React renders `AlertDialog.Close` with `render={<Button variant="outline" />}`.
 */
@Directive({
  selector: '[uiAlertDialogCancel]',
  hostDirectives: [{ directive: AlertDialogClosePrimitive }],
})
class AlertDialogCancel extends Button {
  override readonly variant = input<ButtonVariants['variant']>('outline')
  override readonly size = input<ButtonVariants['size']>('default')

  protected override readonly slot = 'alert-dialog-cancel'
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
}
