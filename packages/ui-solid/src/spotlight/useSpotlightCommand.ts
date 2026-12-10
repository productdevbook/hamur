import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import { useRootInstance } from '../internals/primitive'

/** The command instance the Popup makes, or the error of a part outside the Spotlight. */
export const useSpotlightCommand = () => useRootInstance(comboboxPrimitive, 'Spotlight')
