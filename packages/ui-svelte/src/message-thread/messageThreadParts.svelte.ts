import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

function requireInstance(name: string, component: string) {
  const instance = useInstance(name)
  if (!instance) {
    throw new Error(
      `Base UI: ${component}RootContext is missing. ${component} parts must be placed within <${component}.Root>.`,
    )
  }
  return instance
}

/** A Message makes its instance with the thread's. */
export function useMessageThreadMessage(_uid: string) {
  const root = requireInstance('message-thread', 'MessageThread')
  return () => ({ root })
}

/** A Branches makes its instance with its message's. */
export function useMessageThreadBranches(_uid: string) {
  const message = requireInstance('message-thread-message', 'MessageThreadMessage')
  return () => ({ message })
}

/** A DateSeparator is keyed by its part id. */
export function useMessageThreadDateSeparator(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
) {
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}
