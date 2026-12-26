import { Directive, computed, input } from '@angular/core'
import {
  SegmentGroupIndicator as SegmentGroupIndicatorPrimitive,
  SegmentGroupItem as SegmentGroupItemPrimitive,
  SegmentGroupRoot as SegmentGroupRootPrimitive,
} from '@hamur/ui-angular/segment-group'
import {
  segmentGroupClassName,
  segmentGroupIndicatorClassName,
  segmentGroupItemClassName,
} from '../../styles/segment-group.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiSegmentGroup]',
  hostDirectives: [
    {
      directive: SegmentGroupRootPrimitive,
      inputs: [
        'orientation',
        'value',
        'defaultValue',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'inputRef',
        'id',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'segment-group', '[class]': 'computedClass()' },
})
class SegmentGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(segmentGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiSegmentGroupIndicator]',
  hostDirectives: [
    {
      directive: SegmentGroupIndicatorPrimitive,
      inputs: ['renderBeforeHydration', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'segment-group-indicator', '[class]': 'computedClass()' },
})
class SegmentGroupIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(segmentGroupIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSegmentGroupItem]',
  hostDirectives: [
    {
      directive: SegmentGroupItemPrimitive,
      inputs: [
        'value',
        'id',
        'disabled',
        'readOnly',
        'required',
        'nativeButton',
        'inputRef',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'segment-group-item', '[class]': 'computedClass()' },
})
class SegmentGroupItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(segmentGroupItemClassName, this.userClass()))
}

export { SegmentGroup, SegmentGroupIndicator, SegmentGroupItem }
