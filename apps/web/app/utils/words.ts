/** The words of a filter field, in lower case. */
export const wordsOf = (value: string): string[] => value.toLowerCase().split(/\s+/).filter(Boolean)

export const hasAll = (text: string, words: string[]): boolean => words.every((word) => text.includes(word))

export const lower = (element: Element | null | undefined): string => element?.textContent?.toLowerCase() ?? ""

/** Calls `run` when a field or a choice of the page changes. */
export function onChange(run: () => void): () => void {
  document.addEventListener("input", run)
  return () => document.removeEventListener("input", run)
}
