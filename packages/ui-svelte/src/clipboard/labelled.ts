type Props = Record<string | symbol, any>

/** The author's `aria-label` and `aria-labelledby` go to the slot, which writes them, not to the element. */
export function useLabelled(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
    }),
    rest: () => {
      const { 'aria-label': _, 'aria-labelledby': __, ...others } = rest()
      return others
    },
  }
}
