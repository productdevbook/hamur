import { useLabelled } from '../clipboard/labelled'

type Props = Record<string | symbol, any>

/** A PlayControl is named by the author's `aria-label` or by its own text, so it has a key. */
export function useAnimatedImagePlayControl(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
) {
  return useLabelled(() => ({ ...slotProps(), key: uid }), rest)
}

/** `stillSrc` reaches the Source as an attribute; the slot reads it as its own prop. */
export function useAnimatedImageSource(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({ ...slotProps(), stillSrc: rest().stillSrc }),
    rest: () => {
      const { stillSrc: _, ...others } = rest()
      return others
    },
  }
}

/** The slot writes `srcset` and `sizes`, from the author's while the image is animated. */
export function useAnimatedImageImage(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({ ...slotProps(), srcSet: rest().srcset, sizes: rest().sizes }),
    rest: () => {
      const { srcset: _, sizes: __, ...others } = rest()
      return others
    },
  }
}
