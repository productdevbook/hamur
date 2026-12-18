import {
  BottomNavigationBadge,
  BottomNavigationIcon,
  BottomNavigationItem,
  BottomNavigationLabel,
  BottomNavigationLink,
} from '../../../../src/bottom-navigation/item'
import { BottomNavigationList, BottomNavigationRoot } from '../../../../src/bottom-navigation/parts'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const BottomNavigation = {
  Root: part(BottomNavigationRoot, 'nav'),
  List: part(BottomNavigationList, 'ul'),
  Item: part(BottomNavigationItem, 'li'),
  Link: part(BottomNavigationLink, 'a'),
  Icon: part(BottomNavigationIcon, 'span'),
  Label: part(BottomNavigationLabel, 'span'),
  Badge: part(BottomNavigationBadge, 'span'),
}
