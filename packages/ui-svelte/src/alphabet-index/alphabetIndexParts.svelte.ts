type Props = Record<string | symbol, any>

/** The List's name: the author's `aria-label` or `aria-labelledby` replaces the default one. */
export function useAlphabetIndexList(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
    }),
    rest,
  }
}
