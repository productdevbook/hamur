import { Directive, computed, input } from '@angular/core'
import {
  SaveBarRoot as SaveBarRootPrimitive,
  SaveBarBar as SaveBarBarPrimitive,
  SaveBarStatus as SaveBarStatusPrimitive,
  SaveBarSave as SaveBarSavePrimitive,
  SaveBarDiscard as SaveBarDiscardPrimitive,
} from '@hamur/ui-angular/save-bar'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../../styles/save-bar.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiSaveBar]',
  hostDirectives: [
    {
      directive: SaveBarRootPrimitive,
      inputs: [
        'forms',
        'dirty',
        'saveAction',
        'guard',
        'hotkey',
        'labels',
        'onActionError',
        'actionsRef',
      ],
      outputs: ['discard', 'dirtyChange'],
    },
  ],
})
class SaveBar {}

@Directive({
  selector: '[uiSaveBarBar]',
  hostDirectives: [{ directive: SaveBarBarPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'save-bar-bar', '[class]': 'computedClass()' },
})
class SaveBarBar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(saveBarBarClassName, this.userClass()))
}

@Directive({
  selector: '[uiSaveBarStatus]',
  hostDirectives: [{ directive: SaveBarStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'save-bar-status', '[class]': 'computedClass()' },
})
class SaveBarStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(saveBarStatusClassName, this.userClass()))
}

@Directive({
  selector: '[uiSaveBarSave]',
  hostDirectives: [
    { directive: SaveBarSavePrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'save-bar-save', '[class]': 'computedClass()' },
})
class SaveBarSave {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      saveBarSaveClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiSaveBarDiscard]',
  hostDirectives: [
    { directive: SaveBarDiscardPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'save-bar-discard', '[class]': 'computedClass()' },
})
class SaveBarDiscard {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      saveBarDiscardClassName,
      this.userClass(),
    ),
  )
}

export { SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard }
