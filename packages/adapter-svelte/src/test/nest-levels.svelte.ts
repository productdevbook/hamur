export function levels<T>(initial: T[]): { value: T[] } {
  let value = $state.raw(initial)
  return {
    get value() {
      return value
    },
    set value(next) {
      value = next
    },
  }
}
