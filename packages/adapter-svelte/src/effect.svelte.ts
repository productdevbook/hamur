export function watch(run: () => void | (() => void)): void {
  $effect(run)
}

export function watchPre(run: () => void | (() => void)): void {
  $effect.pre(run)
}
