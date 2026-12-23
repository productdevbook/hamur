type Props = Record<string | symbol, any>

/** A ColumnLabel is keyed by its part id. */
export function useWheelPickerColumnLabel(slotProps: () => Props, rest: () => Props, uid: string) {
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}
