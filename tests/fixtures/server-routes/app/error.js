export default function ErrorPage({ error }) {
  return `<main><h1>Fixture error page</h1><p>${error.status} ${error.message}</p></main>`
}
