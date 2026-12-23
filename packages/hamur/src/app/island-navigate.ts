import { setIslandNavigateError } from "./island-target.ts"

/** Called where islands run: `navigate` of `useRouter()` then names the call that works in an island. */
export function nameNavigateTo(): void {
  setIslandNavigateError("navigate() is not available in an island; call navigateTo(to) of hamur/app")
}
