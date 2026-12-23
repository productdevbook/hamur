type Props = Record<string | symbol, any>

/** The author's `aria-labelledby` is a slot prop of the Viewport. */
export function useZoomableViewViewport(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({ ...slotProps(), 'aria-labelledby': rest()['aria-labelledby'] }),
    rest,
  }
}
