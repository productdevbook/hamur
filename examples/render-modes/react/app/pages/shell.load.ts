const fetchStock = (): Promise<number> => new Promise((resolve) => setTimeout(() => resolve(12), 300))

export function load() {
  return { name: "Lamp", stock: fetchStock() }
}
