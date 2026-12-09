import { Directive } from '@angular/core'
import {
  CollapsiblePanel as CollapsiblePanelPrimitive,
  CollapsibleRoot as CollapsibleRootPrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from '@hamur/ui-angular/collapsible'

// No classes, as in base-vega: the app styles the trigger and panel, and the element's own
// `class` is the part's.

@Directive({
  selector: '[uiCollapsible]',
  hostDirectives: [
    {
      directive: CollapsibleRootPrimitive,
      inputs: ['open', 'defaultOpen', 'disabled', 'className', 'styleFn'],
      outputs: ['openChange'],
    },
  ],
  host: { 'data-slot': 'collapsible' },
})
class Collapsible {}

@Directive({
  selector: '[uiCollapsibleTrigger]',
  hostDirectives: [
    {
      directive: CollapsibleTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'collapsible-trigger' },
})
class CollapsibleTrigger {}

@Directive({
  selector: '[uiCollapsibleContent]',
  hostDirectives: [
    {
      directive: CollapsiblePanelPrimitive,
      inputs: ['hiddenUntilFound', 'keepMounted', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'collapsible-content' },
})
class CollapsibleContent {}

export { Collapsible, CollapsibleContent, CollapsibleTrigger }
