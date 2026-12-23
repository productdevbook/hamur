import {
  CitationArrow,
  CitationBackLink,
  CitationClose,
  CitationList,
  CitationListItem,
  CitationListLink,
  CitationNext,
  CitationNoteRef,
  CitationPage,
  CitationPopup,
  CitationPortal,
  CitationPositioner,
  CitationPrevious,
  CitationRoot,
  CitationStatus,
  CitationTitle,
  CitationTrigger,
  CitationViewport,
} from '../../../../src/citation'
import type { PartDef } from '../../renderer'
import { popoverBasedPortal } from '../popover/based'

const rootOutputs: PartDef['outputs'] = {
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
  onNavigate: ['navigate', (event) => [event.value]],
}

export const Citation = {
  Root: {
    kind: 'part',
    directive: CitationRoot,
    tag: 'div',
    outputs: rootOutputs,
    noElement: true,
  } satisfies PartDef,
  Portal: popoverBasedPortal(CitationPortal, 'hamurCitationPortal', 'Citation'),
  Trigger: {
    kind: 'part',
    directive: CitationTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  NoteRef: { kind: 'part', directive: CitationNoteRef, tag: 'a', outputs: {} } satisfies PartDef,
  Positioner: {
    kind: 'part',
    directive: CitationPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: { kind: 'part', directive: CitationPopup, tag: 'div', outputs: {} } satisfies PartDef,
  Arrow: { kind: 'part', directive: CitationArrow, tag: 'div', outputs: {} } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: CitationViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Close: { kind: 'part', directive: CitationClose, tag: 'button', outputs: {} } satisfies PartDef,
  Title: { kind: 'part', directive: CitationTitle, tag: 'h2', outputs: {} } satisfies PartDef,
  Page: { kind: 'part', directive: CitationPage, tag: 'div', outputs: {} } satisfies PartDef,
  Previous: {
    kind: 'part',
    directive: CitationPrevious,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Next: { kind: 'part', directive: CitationNext, tag: 'button', outputs: {} } satisfies PartDef,
  Status: { kind: 'part', directive: CitationStatus, tag: 'div', outputs: {} } satisfies PartDef,
  ListLink: { kind: 'part', directive: CitationListLink, tag: 'a', outputs: {} } satisfies PartDef,
  List: { kind: 'part', directive: CitationList, tag: 'ol', outputs: {} } satisfies PartDef,
  ListItem: { kind: 'part', directive: CitationListItem, tag: 'li', outputs: {} } satisfies PartDef,
  BackLink: { kind: 'part', directive: CitationBackLink, tag: 'a', outputs: {} } satisfies PartDef,
}
