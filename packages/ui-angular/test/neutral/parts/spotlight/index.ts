import {
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightGroup,
  SpotlightGroupLabel,
  SpotlightHandle,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightRoot,
  SpotlightSeparator,
  SpotlightStatus,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
  createSpotlightHandle,
} from '../../../../src/spotlight'
import type { PartDef } from '../../renderer'
import { Combobox } from '../combobox'
import { popoverBasedPortal } from '../popover/based'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const Spotlight = {
  Root: {
    kind: 'part',
    directive: SpotlightRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    },
    noElement: true,
  } satisfies PartDef,
  Trigger: part(SpotlightTrigger, 'button'),
  Portal: popoverBasedPortal(SpotlightPortal, 'hamurSpotlightPortal', 'Spotlight'),
  Backdrop: part(SpotlightBackdrop, 'div'),
  Viewport: part(SpotlightViewport, 'div'),
  Popup: part(SpotlightPopup, 'div'),
  Title: part(SpotlightTitle, 'h2'),
  Description: part(SpotlightDescription, 'p'),
  Close: part(SpotlightClose, 'button'),
  Input: part(SpotlightInput, 'input'),
  List: part(SpotlightList, 'div'),
  Group: part(SpotlightGroup, 'div'),
  GroupLabel: part(SpotlightGroupLabel, 'div'),
  Collection: Combobox.Collection,
  Item: part(SpotlightItem, 'div'),
  Separator: part(SpotlightSeparator, 'div'),
  Empty: part(SpotlightEmpty, 'div'),
  Status: part(SpotlightStatus, 'div'),
  Handle: SpotlightHandle,
  createHandle: createSpotlightHandle,
}
