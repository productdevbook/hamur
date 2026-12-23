type Props = Record<string | symbol, any>

/** `getItemText` and `getInitialElement` are for a component made of Log: the Root takes neither. */
export function useLogRootOptions(_uid: string) {
  return () => ({})
}

/** An Item is keyed by its part id. */
export function useLogItem(slotProps: () => Props, rest: () => Props, uid: string) {
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}
