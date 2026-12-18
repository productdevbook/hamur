let renders = 0

export function load() {
  return { render: ++renders }
}
