type Props = Record<string | symbol, any>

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
