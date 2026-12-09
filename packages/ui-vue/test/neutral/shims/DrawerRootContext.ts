import { useDrawerRootContext as useContext } from '../../../src/drawer'

/** Upstream's `useDrawerRootContext(optional)`; the context reads reactively. */
export function useDrawerRootContext(optional?: boolean) {
  return optional ? useContext(true) : useContext()
}
