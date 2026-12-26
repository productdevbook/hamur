import { Directive, computed, input } from '@angular/core'
import { Button as ButtonPrimitive } from '@hamur/ui-angular/button'
import type { VariantProps } from 'class-variance-authority'
import {
  inputGroupAddonVariants,
  inputGroupButtonVariants,
  inputGroupClassName,
  inputGroupInputClassName,
  inputGroupTextareaClassName,
  inputGroupTextClassName,
} from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { Input } from '../input/input.ts'
import { Textarea } from '../textarea/textarea.ts'

type InputGroupAddonVariants = VariantProps<typeof inputGroupAddonVariants>
type ButtonVariants = VariantProps<typeof buttonVariants>
type InputGroupButtonVariants = VariantProps<typeof inputGroupButtonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiInputGroup]',
  host: { 'data-slot': 'input-group', role: 'group', '[class]': 'computedClass()' },
})
class InputGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(inputGroupClassName, this.userClass()))
}

/**
 * `<div uiInputGroupAddon align="inline-end">`. Unlike shadcn's, the addon does not focus the
 * input when clicked: these files hold markup only, no event handlers of their own. Wrap the
 * group in a `<label>` to get the same click target.
 */
@Directive({
  selector: '[uiInputGroupAddon]',
  host: {
    role: 'group',
    'data-slot': 'input-group-addon',
    '[attr.data-align]': 'align()',
    '[class]': 'computedClass()',
  },
})
class InputGroupAddon {
  readonly align = input<InputGroupAddonVariants['align']>('inline-start')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(inputGroupAddonVariants({ align: this.align() }), this.userClass()),
  )
}

/**
 * `<button uiInputGroupButton>`: a Base UI button styled as the button item's ghost variant at
 * its default size, with the group's `size` (`xs` by default) on top, written to `data-size`.
 * It does not extend `Button`, whose `size` takes other values. Write `type="submit"` on the
 * element for another type.
 */
@Directive({
  selector: '[uiInputGroupButton]',
  hostDirectives: [
    {
      directive: ButtonPrimitive,
      inputs: [
        'disabled',
        'focusableWhenDisabled',
        'nativeButton',
        'className',
        'styleFn',
        'clickAction',
        'onActionError',
      ],
    },
  ],
  host: { 'data-slot': 'button', '[attr.data-size]': 'size()', '[class]': 'computedClass()' },
})
class InputGroupButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<InputGroupButtonVariants['size']>('xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: 'default' }),
      inputGroupButtonVariants({ size: this.size() }),
      this.userClass(),
    ),
  )
}

/** `<span uiInputGroupText>`. */
@Directive({
  selector: '[uiInputGroupText]',
  host: { '[class]': 'computedClass()' },
})
class InputGroupText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(inputGroupTextClassName, this.userClass()))
}

/** `<input uiInputGroupInput>`: the Input item with the control slot. */
@Directive({ selector: '[uiInputGroupInput]' })
class InputGroupInput extends Input {
  protected override readonly slot = 'input-group-control'
  protected override readonly partClass = inputGroupInputClassName
}

/** `<textarea uiInputGroupTextarea>`: the Textarea item with the control slot. */
@Directive({ selector: '[uiInputGroupTextarea]' })
class InputGroupTextarea extends Textarea {
  protected override readonly slot = 'input-group-control'
  protected override readonly partClass = inputGroupTextareaClassName
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupInput,
  InputGroupTextarea,
}
