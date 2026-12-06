import "../app/pages/index.tsx"

// The dev client takes an edit of a Qwik file as a reload: the entry accepts the update and, evaluated again, reloads.
if (import.meta.hot) {
  import.meta.hot.accept()
  if (import.meta.hot.data.loaded) location.reload()
  import.meta.hot.data.loaded = true
}
