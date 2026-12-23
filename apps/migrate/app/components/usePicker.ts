import { useHead, useRouter } from "@hamur/adapter-react"
import { useCallback, useRef } from "react"
import { useShortcuts } from "../../../ui/app/lib/shortcuts.ts"

/** Keeps the choices in the address: the page stays, and the address can be shared as it is. */
export function useAddress() {
  const { navigate } = useRouter()
  return useCallback((path: string) => void navigate(path, { replace: true, shallow: true, scroll: false }), [navigate])
}

/** A key of the case presses the cap that shows it. */
export function useCaseKeys() {
  const board = useRef<HTMLDivElement>(null)
  useShortcuts(board, (key) => {
    const cap = board.current?.querySelector<HTMLElement>(`button[data-key="${CSS.escape(key)}"]`)
    cap?.click()
    return !!cap
  })
  return board
}

export const useTextAlternate = (textPath: string) =>
  useHead({ link: [{ rel: "alternate", type: "text/plain", href: textPath, title: "The prompt as text" }] })
