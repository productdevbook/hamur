/** How often each of some names was met, and where first. */
export class Tally {
  readonly names = new Map<string, { count: number; first: string }>()
  add(name: string, where: string, count: number = 1): void {
    const met = this.names.get(name)
    if (met) met.count += count
    else this.names.set(name, { count, first: where })
  }
  addAll(other: Tally): void {
    for (const [name, { count, first }] of other.names) this.add(name, first, count)
  }
  get total(): number {
    return [...this.names.values()].reduce((sum, { count }) => sum + count, 0)
  }
}
