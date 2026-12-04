import { Link } from "@hamur/adapter-html"
import logo from "../assets/logo.png"
import "./index.css"

export default function Home(): string {
  return `<main><h1>Home</h1><img id="logo" src="${logo}" alt="">${Link({ to: "/about", children: "About" })}</main>`
}
