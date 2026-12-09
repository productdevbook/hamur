/**
 * The framework-agnostic part of `FloatingDelayGroup`: once one popup of a group opens, the others
 * open instantly until `timeoutMs` passes after it closes. Based on `NextFloatingDelayGroup` from
 * `@floating-ui/react`. The adapters own the group object (provider) and call the member functions
 * from their layout effects, in the order the React mirror does.
 */
import { getDelay } from './hoverShared'
import type { Delay } from './hoverIntent'
import { Timeout } from './timeout'
import type { RefLike } from './types'

export interface DelayGroupMember {
  /** Closes the popup because another popup in the group opened. */
  closeForSibling(): void
  setIsInstantPhase(value: boolean): void
}

export interface DelayGroup {
  hasProvider: boolean
  timeoutMs: number
  delayRef: RefLike<Delay>
  initialDelayRef: RefLike<Delay>
  timeout: Timeout
  currentIdRef: RefLike<string | null | undefined>
  currentContextRef: RefLike<DelayGroupMember | null>
}

export function createDelayGroup(delay: Delay, timeoutMs = 0, hasProvider = true): DelayGroup {
  return {
    hasProvider,
    timeoutMs,
    delayRef: { current: delay },
    initialDelayRef: { current: delay },
    timeout: new Timeout(),
    currentIdRef: { current: null },
    currentContextRef: { current: null },
  }
}

/** The group a popup without a provider reads: no grouping, no delay. */
export function createDefaultDelayGroup(): DelayGroup {
  return createDelayGroup(0, 0, false)
}

/** The provider's `delay` changed. */
export function setDelayGroupDelay(group: DelayGroup, delay: Delay) {
  group.initialDelayRef.current = delay

  if (!group.currentIdRef.current) {
    group.delayRef.current = delay
    return
  }

  group.delayRef.current = {
    open: getDelay(group.delayRef.current, 'open'),
    close: getDelay(delay, 'close'),
  }
}

function unsetDelayGroup(group: DelayGroup) {
  group.currentContextRef.current?.setIsInstantPhase(false)
  group.currentIdRef.current = null
  group.currentContextRef.current = null
  group.delayRef.current = group.initialDelayRef.current
  group.timeout.clear()
}

export interface DelayGroupMemberOptions {
  open: boolean
  /** The popup's `defaultPopupId`. */
  id: string | undefined
  /** Reads the popup's current open state (store `open`). */
  isOpen: () => boolean
  /** The open state as of the latest render, read by the cleanup. */
  openRef: RefLike<boolean>
  member: DelayGroupMember
}

/**
 * A member closed: leaves the instant phase and resets the group, after `timeoutMs` when set.
 * Returns the cleanup for the next run.
 */
export function syncDelayGroupClose(
  group: DelayGroup,
  options: Pick<DelayGroupMemberOptions, 'open' | 'id' | 'isOpen' | 'openRef' | 'member'>,
): (() => void) | undefined {
  const { open, id, isOpen, openRef, member } = options

  if (!group.currentIdRef.current) {
    return undefined
  }

  if (!open && group.currentIdRef.current === id) {
    member.setIsInstantPhase(false)

    if (group.timeoutMs) {
      const closingId = id
      group.timeout.start(group.timeoutMs, () => {
        // If another tooltip has taken over the group, skip resetting.
        if (isOpen() || (group.currentIdRef.current && group.currentIdRef.current !== closingId)) {
          return
        }
        unsetDelayGroup(group)
      })
      return () => {
        if (openRef.current || group.currentIdRef.current !== closingId) {
          group.timeout.clear()
        }
      }
    }

    unsetDelayGroup(group)
  }

  return undefined
}

/** A member opened: it takes over the group and closes the one that held it. */
export function syncDelayGroupOpen(
  group: DelayGroup,
  options: Pick<DelayGroupMemberOptions, 'open' | 'id' | 'member'>,
) {
  const { open, id, member } = options
  if (!open) {
    return
  }

  const prevContext = group.currentContextRef.current
  const prevId = group.currentIdRef.current

  // A new tooltip is opening, so cancel any pending timeout that would reset
  // the group's delay back to the initial value.
  group.timeout.clear()
  group.currentContextRef.current = member
  group.currentIdRef.current = id
  group.delayRef.current = {
    open: 0,
    close: getDelay(group.initialDelayRef.current, 'close'),
  }

  if (prevId !== null && prevId !== id) {
    member.setIsInstantPhase(true)
    prevContext?.setIsInstantPhase(true)
    prevContext?.closeForSibling()
  } else {
    member.setIsInstantPhase(false)
    prevContext?.setIsInstantPhase(false)
  }
}

/** A member unmounted (or its id changed). */
export function releaseDelayGroup(
  group: DelayGroup,
  id: string | undefined,
  openRef: RefLike<boolean>,
) {
  if (group.currentIdRef.current === id) {
    group.currentContextRef.current = null

    if (!openRef.current) {
      return
    }

    group.currentIdRef.current = null
    group.delayRef.current = group.initialDelayRef.current
    group.timeout.clear()
  }
}
