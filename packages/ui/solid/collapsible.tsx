import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-solid/collapsible'
import type {
  CollapsiblePanelProps,
  CollapsibleRootProps,
  CollapsibleTriggerProps,
} from '@hamur/ui-solid/collapsible'

// No classes, as in base-vega: the app styles the trigger and panel.
function Collapsible(props: CollapsibleRootProps) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger(props: CollapsibleTriggerProps) {
  return <CollapsiblePrimitive.Trigger data-slot="collapsible-trigger" {...props} />
}

function CollapsibleContent(props: CollapsiblePanelProps) {
  return <CollapsiblePrimitive.Panel data-slot="collapsible-content" {...props} />
}

export { Collapsible, CollapsibleContent, CollapsibleTrigger }
