import { Link, LoadingIndicator, Outlet, useData, useHead, useNavigation, useRoute } from "@hamur/adapter-html"

export default function App(): string {
  const navigation = useNavigation()
  useHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
  const nav = `<nav>${Link({ to: "/", children: "Root home" })}${Link({ to: "/bare", children: "Root bare" })}</nav>`
  return `<div class="root"><p>App root</p><p>Root data: ${JSON.stringify(useData())}</p><p>Root route: ${useRoute().name}</p><button type="button">Root count: 0</button>${nav}${LoadingIndicator()}<p id="k66-pending">${navigation.pending}</p>${Outlet()}</div>`
}
