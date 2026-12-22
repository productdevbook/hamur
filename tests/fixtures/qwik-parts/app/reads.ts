export const readFast = () => 1

export const readSlow = () => new Promise<number>((resolve) => setTimeout(() => resolve(2), 300))
