import { Component, computed, input } from '@angular/core'
import {
  SwitchRoot as SwitchRootPrimitive,
  SwitchThumb as SwitchThumbPrimitive,
} from '@hamur/ui-angular/switch'
import { switchClassName, switchThumbClassName } from '../../styles/switch.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<span uiSwitch size="sm">`: the Base UI switch and its thumb. The sizes key on `data-size`;
 * the hidden input is inserted after it by `@hamur/ui-angular`.
 */
@Component({
  selector: '[uiSwitch]',
  imports: [SwitchThumbPrimitive],
  hostDirectives: [
    {
      directive: SwitchRootPrimitive,
      inputs: [
        'checked',
        'defaultChecked',
        'disabled',
        'readOnly',
        'required',
        'nativeButton',
        'id',
        'name',
        'form',
        'value',
        'uncheckedValue',
        'inputRef',
        'className',
        'styleFn',
        'checkedChangeAction',
        'onActionError',
      ],
      outputs: ['checkedChange'],
    },
  ],
  host: { 'data-slot': 'switch', '[attr.data-size]': 'size()', '[class]': 'computedClass()' },
  template: `<span hamurSwitchThumb data-slot="switch-thumb" [class]="thumbClassName"></span>`,
})
class Switch {
  readonly size = input<'sm' | 'default'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly thumbClassName = switchThumbClassName
  protected readonly computedClass = computed(() => cn(switchClassName, this.userClass()))
}

export { Switch }
