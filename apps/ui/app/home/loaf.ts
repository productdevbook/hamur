/** The loaf at the first stations, `[half width, height, fill, opacity of the cuts]`; from the last one on it is baked. */
export const LOAVES: [w: number, h: number, fill: string, cuts: number][] = [
  [100, 48, 'f7efdf', 0],
  [72, 104, 'f0dfb8', 0],
  [112, 74, 'f0dfb8', 0],
  [112, 74, 'f0dfb8', 0],
  [138, 112, 'f3e2bd', 0],
  [142, 124, 'd9993f', 0.8],
  [140, 122, 'c9772a', 1],
]

const n = (value: number) => Math.round(value * 100) / 100

export const doughPath = (w: number, h: number) =>
  `M${n(-w * 0.9)} 0 C${n(-w * 1.16)} ${n(-h * 0.5)} ${n(-w * 0.72)} ${n(-h)} 0 ${n(-h)} C${n(w * 0.72)} ${n(-h)} ${n(w * 1.16)} ${n(-h * 0.5)} ${n(w * 0.9)} 0 Q0 10 ${n(-w * 0.9)} 0 Z`

export const cutsPath = (w: number, h: number) =>
  [-0.42, 0, 0.42]
    .map((k) => {
      const down = Math.abs(k)
      return `M${n(w * (k - 0.1))} ${n(-h * 0.8 + down * 22)} Q${n(w * (k + 0.12))} ${n(-h * 0.66 + down * 22)} ${n(w * (k + 0.1))} ${n(-h * 0.42 + down * 16)}`
    })
    .join(' ')
