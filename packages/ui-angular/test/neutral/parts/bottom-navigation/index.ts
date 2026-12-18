import {
  BottomNavigationBadge,
  BottomNavigationIcon,
  BottomNavigationItem,
  BottomNavigationLabel,
  BottomNavigationLink,
  BottomNavigationList,
  BottomNavigationRoot,
} from '../../../../src/bottom-navigation'
import type { PartDef } from '../../renderer'

export const BottomNavigation = {
  Root: {
    kind: 'part',
    directive: BottomNavigationRoot,
    tag: 'nav',
    outputs: {},
  } satisfies PartDef,
  List: {
    kind: 'part',
    directive: BottomNavigationList,
    tag: 'ul',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: BottomNavigationItem,
    tag: 'li',
    outputs: {},
  } satisfies PartDef,
  Link: {
    kind: 'part',
    directive: BottomNavigationLink,
    tag: 'a',
    outputs: {},
  } satisfies PartDef,
  Icon: {
    kind: 'part',
    directive: BottomNavigationIcon,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Label: {
    kind: 'part',
    directive: BottomNavigationLabel,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Badge: {
    kind: 'part',
    directive: BottomNavigationBadge,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
