'use client'
import * as React from 'react'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import { instanceContext, useRootInstance } from '../../internals/primitive'

/** The command instance the Popup makes, or the error of a part outside the Spotlight. */
export const useSpotlightCommand = () =>
  useRootInstance(instanceContext(comboboxPrimitive), 'Spotlight')

/** A Combobox part of the command instance, named Spotlight's when it is outside the Popup. */
export function spotlightCommandPart(Part: React.ElementType) {
  return function SpotlightCommandPart(props: Record<string, unknown>) {
    useSpotlightCommand()
    return <Part {...props} />
  }
}
