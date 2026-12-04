const data: { startedAt?: number } = import.meta.hot ? import.meta.hot.data : {}
const startedAt = (data.startedAt ??= Date.now())

const timer = setInterval(() => {
  document.title = `up ${Math.round((Date.now() - startedAt) / 1000)} s`
}, 1000)

if (import.meta.hot) {
  import.meta.hot.dispose(() => clearInterval(timer))
}

export const started = startedAt
