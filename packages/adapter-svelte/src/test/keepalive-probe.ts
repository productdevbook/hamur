export const probe = {
  counts: new Map<string, () => number>(),
  setters: new Map<string, (value: number) => void>(),
  log: [] as string[],
  seen: new Set<string>(),
}
