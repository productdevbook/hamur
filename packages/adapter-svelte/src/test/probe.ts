export const probe: { write: (data: number[]) => void; calls: string[]; client: unknown } = {
  write: () => {},
  calls: [],
  client: undefined,
}
