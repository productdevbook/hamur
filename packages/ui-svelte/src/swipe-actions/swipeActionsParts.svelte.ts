type Props = Record<string | symbol, any>

/** Actions, an Action and a Trigger are keyed by their part id. */
export function useSwipeActionsKeyed(slotProps: () => Props, rest: () => Props, uid: string) {
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}
