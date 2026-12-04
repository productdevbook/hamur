import "@hamur/adapter-react"

document.addEventListener("hamur:beforenavigate", (event) => {
  if (event.detail.to?.startsWith("/admin") && !document.cookie.includes("admin=1")) event.preventDefault()
})

document.addEventListener("hamur:navigate", (event) => console.log("leaving", event.detail.from))

document.addEventListener("hamur:afternavigate", (event) => {
  console.log(event.detail.type, event.detail.to)
})
