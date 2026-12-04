import { Link } from "@hamur/adapter-html"
import logo from "../assets/logo.svg"
import "../assets/home.css"

export default function Home(): string {
  return `<h1>Home</h1><img alt="logo" src="${logo}">${Link({ to: "/about", children: "About" })}`
}
