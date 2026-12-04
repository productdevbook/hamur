const fetchReviews = (): Promise<string[]> =>
  new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

export function load() {
  return { title: "Lamp", reviews: fetchReviews() }
}
