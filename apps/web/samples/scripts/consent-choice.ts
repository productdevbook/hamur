const KEY = "consent"

export function readChoice(): "yes" | "no" | undefined {
  try {
    const value = localStorage.getItem(KEY)
    return value === "yes" || value === "no" ? value : undefined
  } catch {
    return undefined
  }
}

export function saveChoice(choice: "yes" | "no"): void {
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    return
  }
}
