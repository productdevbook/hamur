'use client'

import type * as React from 'react'
import { SortableList as SortableListPrimitive } from '@hamur/ui-react/sortable-list'
import {
  sortableListClassName,
  sortableListHandleClassName,
  sortableListHorizontalIconClassName,
  sortableListIconClassName,
  sortableListItemClassName,
  sortableListListClassName,
  sortableListMoveButtonClassName,
  sortableListMoveHorizontalIconClassName,
  sortableListVerticalIconClassName,
} from '../styles/sortable-list.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type SortableListMoveTarget = SortableListPrimitive.MoveButton.Props['to']

const verticalDots = [
  [9, 12],
  [9, 5],
  [9, 19],
  [15, 12],
  [15, 5],
  [15, 19],
]
const horizontalDots = [
  [12, 9],
  [19, 9],
  [5, 9],
  [12, 15],
  [19, 15],
  [5, 15],
]

const moveIcons: Record<SortableListMoveTarget, { vertical: string[]; horizontal: string[] }> = {
  previous: { vertical: ['m18 15-6-6-6 6'], horizontal: ['m15 18-6-6 6-6'] },
  next: { vertical: ['m6 9 6 6 6-6'], horizontal: ['m9 18 6-6-6-6'] },
  first: {
    vertical: ['m17 11-5-5-5 5', 'm17 18-5-5-5 5'],
    horizontal: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  },
  last: {
    vertical: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'],
    horizontal: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  },
}

function SvgIcon({ children, className, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(sortableListIconClassName, className)}
      {...props}
    >
      {children}
    </svg>
  )
}

function SortableList({ className, ...props }: SortableListPrimitive.Root.Props) {
  return (
    <SortableListPrimitive.Root
      data-slot="sortable-list"
      className={cn(sortableListClassName, className)}
      {...props}
    />
  )
}

function SortableListList({ className, ...props }: SortableListPrimitive.List.Props) {
  return (
    <SortableListPrimitive.List
      data-slot="sortable-list-list"
      className={cn(sortableListListClassName, className)}
      {...props}
    />
  )
}

function SortableListItem({ className, ...props }: SortableListPrimitive.Item.Props) {
  return (
    <SortableListPrimitive.Item
      data-slot="sortable-list-item"
      className={cn(sortableListItemClassName, className)}
      {...props}
    />
  )
}

function SortableListHandle({ className, children, ...props }: SortableListPrimitive.Handle.Props) {
  return (
    <SortableListPrimitive.Handle
      data-slot="sortable-list-handle"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        sortableListHandleClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={sortableListVerticalIconClassName}>
            {verticalDots.map(([cx, cy]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1" />
            ))}
          </SvgIcon>
          <SvgIcon className={sortableListHorizontalIconClassName}>
            {horizontalDots.map(([cx, cy]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1" />
            ))}
          </SvgIcon>
        </>
      )}
    </SortableListPrimitive.Handle>
  )
}

function SortableListMoveButton({
  className,
  children,
  to,
  ...props
}: SortableListPrimitive.MoveButton.Props) {
  return (
    <SortableListPrimitive.MoveButton
      data-slot="sortable-list-move-button"
      to={to}
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        sortableListMoveButtonClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={sortableListVerticalIconClassName}>
            {moveIcons[to].vertical.map((d) => (
              <path key={d} d={d} />
            ))}
          </SvgIcon>
          <SvgIcon className={sortableListMoveHorizontalIconClassName}>
            {moveIcons[to].horizontal.map((d) => (
              <path key={d} d={d} />
            ))}
          </SvgIcon>
        </>
      )}
    </SortableListPrimitive.MoveButton>
  )
}

export {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
}
