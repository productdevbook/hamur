/** Counts the array pushes, array iteration steps and property definitions `run` makes, so a test can assert that work grows linearly with its input without reading a clock. */
export async function stepsOf(run: () => unknown): Promise<number> {
  const proto = Array.prototype as unknown as Record<PropertyKey, (...args: unknown[]) => unknown>
  const { push, [Symbol.iterator]: values } = proto
  const { defineProperty } = Object
  let steps = 0
  proto.push = function (this: unknown[], ...items: unknown[]) {
    steps += items.length
    return push!.apply(this, items)
  }
  proto[Symbol.iterator] = function (this: unknown[]) {
    const inner = values!.call(this) as Iterator<unknown>
    return {
      next: () => {
        steps++
        return inner.next()
      },
      [Symbol.iterator]() {
        return this
      },
    }
  }
  Object.defineProperty = ((...args: Parameters<typeof defineProperty>) => {
    steps++
    return defineProperty(...args)
  }) as typeof defineProperty
  try {
    await run()
  } finally {
    proto.push = push!
    proto[Symbol.iterator] = values!
    Object.defineProperty = defineProperty
  }
  return steps
}
