/**
 * Lets any number of jobs run together (`shared`) and one run apart from all the others
 * (`exclusive`). A waiting `exclusive` stops new `shared` ones from starting, so it is not starved.
 */
export function createGate() {
  let running = 0
  let alone = false
  let waitingAlone = 0
  const queue: (() => void)[] = []
  const wake = () => {
    for (const next of queue.splice(0)) next()
  }
  const enter = async (exclusive: boolean) => {
    if (exclusive) waitingAlone++
    while (alone || (exclusive ? running > 0 : waitingAlone > 0)) {
      await new Promise<void>((resolve) => queue.push(resolve))
    }
    if (exclusive) {
      waitingAlone--
      alone = true
    } else running++
  }
  const leave = (exclusive: boolean) => {
    if (exclusive) alone = false
    else running--
    wake()
  }
  const run = async <T>(exclusive: boolean, work: () => Promise<T>) => {
    await enter(exclusive)
    try {
      return await work()
    } finally {
      leave(exclusive)
    }
  }
  return {
    shared: <T>(work: () => Promise<T>) => run(false, work),
    exclusive: <T>(work: () => Promise<T>) => run(true, work),
  }
}
