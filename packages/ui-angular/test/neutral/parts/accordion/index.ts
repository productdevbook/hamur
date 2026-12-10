import {
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionRoot,
  AccordionTrigger,
} from '../../../../src/accordion'
import type { PartDef } from '../../renderer'

export const Accordion = {
  Root: {
    kind: 'part',
    directive: AccordionRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: AccordionItem,
    tag: 'div',
    outputs: {
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
    },
  } satisfies PartDef,
  Header: { kind: 'part', directive: AccordionHeader, tag: 'h3', outputs: {} } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: AccordionTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Panel: { kind: 'part', directive: AccordionPanel, tag: 'div', outputs: {} } satisfies PartDef,
}
