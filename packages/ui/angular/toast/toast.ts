import { Component, Directive, computed, input } from '@angular/core'
import {
  ToastAction as ToastActionPrimitive,
  ToastArrow as ToastArrowPrimitive,
  ToastClose as ToastClosePrimitive,
  ToastContent as ToastContentPrimitive,
  ToastDescription as ToastDescriptionPrimitive,
  ToastPortal as ToastPortalPrimitive,
  ToastPositioner as ToastPositionerPrimitive,
  ToastProvider as ToastProviderPrimitive,
  ToastRoot as ToastPrimitive,
  ToastTitle as ToastTitlePrimitive,
  ToastViewport as ToastViewportPrimitive,
  createToastManager as createToastManagerPrimitive,
  injectToastManager,
  provideDefaultInputs,
} from '@hamur/ui-angular/toast'
import {
  toastActionClassName,
  toastClassName,
  toastCloseClassName,
  toastContentClassName,
  toastDescriptionClassName,
  toastIconClassName,
  toastIconErrorClassName,
  toastIconLoadingClassName,
  toastTextClassName,
  toastTitleClassName,
  toastViewportClassName,
  toastPositionerClassName,
  toastArrowClassName,
} from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button/button.ts'

type ButtonVariants = NonNullable<Parameters<typeof buttonVariants>[0]>
type ClassValue = Parameters<typeof cn>[number]

const createToastManager = createToastManagerPrimitive

/**
 * The toasts of the `ToastProvider` above the caller, from an injection context (Base UI's
 * `injectToastManager`, React's hook).
 */
const useToastManager = injectToastManager

// The manager `Toaster` uses unless given another: `toast.add({ title })` from anywhere shows a
// toast, as base-vega's does. It is Base UI's `createToastManager`, not state of this file's own.
const toast = createToastManager()

/** On an `ng-container`, as `Toast.Provider` has no element: `<ng-container uiToastProvider>`. */
@Directive({
  selector: '[uiToastProvider]',
  hostDirectives: [
    { directive: ToastProviderPrimitive, inputs: ['timeout', 'limit', 'toastManager'] },
  ],
})
class ToastProvider {}

/** On an `ng-template`: `<ng-template uiToastPortal>`. */
@Directive({
  selector: 'ng-template[uiToastPortal]',
  hostDirectives: [
    { directive: ToastPortalPrimitive, inputs: ['container', 'className', 'styleFn', 'attrs'] },
  ],
})
class ToastPortal {}

@Directive({
  selector: '[uiToastViewport]',
  hostDirectives: [{ directive: ToastViewportPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'toast-viewport', '[class]': 'computedClass()' },
})
class ToastViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toastViewportClassName, this.userClass()))
}

/** `<div uiToast [toast]="item">`, one per toast of `useToastManager().toasts()`. */
@Directive({
  selector: '[uiToast]',
  hostDirectives: [
    { directive: ToastPrimitive, inputs: ['toast', 'swipeDirection', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'toast', '[class]': 'computedClass()' },
})
class Toast {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toastClassName, this.userClass()))
}

@Directive({
  selector: '[uiToastContent]',
  hostDirectives: [{ directive: ToastContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'toast-content', '[class]': 'computedClass()' },
})
class ToastContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toastContentClassName, this.userClass()))
}

/** The toast's `title`, unless the element has content of its own. */
@Directive({
  selector: '[uiToastTitle]',
  hostDirectives: [{ directive: ToastTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'toast-title', '[class]': 'computedClass()' },
})
class ToastTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toastTitleClassName, this.userClass()))
}

/** The toast's `description`, unless the element has content of its own. */
@Directive({
  selector: '[uiToastDescription]',
  hostDirectives: [
    { directive: ToastDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'toast-description', '[class]': 'computedClass()' },
})
class ToastDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(toastDescriptionClassName, this.userClass()))
}

/**
 * `<button uiToastAction>`: the Base UI action on the Button item, `outline` `sm` by default, as
 * React renders it with `render={<Button variant="outline" size="sm" />}`. Its text and props are
 * the toast's `actionProps`; without them it is not in the document.
 */
@Directive({
  selector: '[uiToastAction]',
  hostDirectives: [{ directive: ToastActionPrimitive }],
})
class ToastAction extends Button {
  override readonly variant = input<ButtonVariants['variant']>('outline')
  override readonly size = input<ButtonVariants['size']>('sm')

  protected override readonly slot = 'toast-action'
  protected override readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      toastActionClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiToastClose>`: the Base UI close on the Button item, `ghost` `icon-sm` by default,
 * with lucide's `X` unless it has content of its own.
 */
@Component({
  selector: '[uiToastClose]',
  hostDirectives: [{ directive: ToastClosePrimitive }],
  host: { 'aria-label': 'Close toast' },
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
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class ToastClose extends Button {
  override readonly variant = input<ButtonVariants['variant']>('ghost')
  override readonly size = input<ButtonVariants['size']>('icon-sm')

  protected override readonly slot = 'toast-close'
  protected override readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      toastCloseClassName,
      this.userClass(),
    ),
  )
}

/**
 * The toasts of the provider above it, each with the icon of its `type` (as base-vega's: none for
 * a type it does not know), its text, action and close button. React's `ToastList`, not exported;
 * a component so it can read the provider that `Toaster`'s template holds. Its host has no box.
 */
@Component({
  selector: '[uiToastList]',
  imports: [Toast, ToastAction, ToastClose, ToastContent, ToastDescription, ToastTitle],
  host: { style: 'display: contents' },
  template: `
    @for (item of manager.toasts(); track item.id) {
      <div uiToast [toast]="item">
        <div uiToastContent>
          @switch (item.type) {
            @case ('success') {
              <span data-slot="toast-icon" [class]="iconClassName">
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
                  <circle cx="12" cy="12" r="10" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </span>
            }
            @case ('info') {
              <span data-slot="toast-icon" [class]="iconClassName">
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
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
              </span>
            }
            @case ('warning') {
              <span data-slot="toast-icon" [class]="iconClassName">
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
                  <path
                    d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"
                  />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>
              </span>
            }
            @case ('error') {
              <span data-slot="toast-icon" [class]="iconClassName">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  [class]="iconErrorClassName"
                >
                  <path d="m15 9-6 6" />
                  <path
                    d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z"
                  />
                  <path d="m9 9 6 6" />
                </svg>
              </span>
            }
            @case ('loading') {
              <span data-slot="toast-icon" [class]="iconClassName">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  [class]="iconLoadingClassName"
                >
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
              </span>
            }
          }
          <div [class]="textClassName">
            <div uiToastTitle></div>
            <div uiToastDescription></div>
          </div>
          <button uiToastAction></button>
          <button uiToastClose></button>
        </div>
      </div>
    }
  `,
})
class ToastList {
  protected readonly manager = useToastManager()
  protected readonly iconClassName = toastIconClassName
  protected readonly iconErrorClassName = toastIconErrorClassName
  protected readonly iconLoadingClassName = toastIconLoadingClassName
  protected readonly textClassName = toastTextClassName
}

/**
 * `<div uiToaster></div>`, once near the root of the app: the host is the Base UI provider, with
 * the exported `toast` manager unless given another (`provideDefaultInputs`; a bound
 * `toastManager` wins) and its `timeout` and `limit`, then the content written inside it (below
 * the provider, as React's children) and the portal and viewport with every toast. The host has
 * no box.
 */
@Component({
  selector: '[uiToaster]',
  imports: [ToastList, ToastPortalPrimitive, ToastViewport],
  hostDirectives: [
    { directive: ToastProviderPrimitive, inputs: ['toastManager', 'timeout', 'limit'] },
  ],
  providers: [provideDefaultInputs(ToastProviderPrimitive, { toastManager: toast })],
  host: { style: 'display: contents' },
  template: `
    <ng-content />
    <ng-template hamurToastPortal [attrs]="portalAttrs">
      <div uiToastViewport><div uiToastList></div></div>
    </ng-template>
  `,
})
class Toaster {
  protected readonly portalAttrs = { 'data-slot': 'toast-portal' }
}

@Directive({
  selector: '[uiToastPositioner]',
  hostDirectives: [
    {
      directive: ToastPositionerPrimitive,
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
        'toast',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'toast-positioner', '[class]': 'computedClass()' },
})
class ToastPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(toastPositionerClassName, this.userClass()))
}

@Directive({
  selector: '[uiToastArrow]',
  hostDirectives: [{ directive: ToastArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'toast-arrow', '[class]': 'computedClass()' },
})
class ToastArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(toastArrowClassName, this.userClass()))
}

export {
  ToastArrow,
  ToastPositioner,
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  useToastManager,
}
