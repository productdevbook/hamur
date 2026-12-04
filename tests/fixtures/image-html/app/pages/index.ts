import { getImage, getSizes } from "@hamur/image/html"

export default function Home(): string {
  const urls = {
    photo: getImage("/photos/a.jpg", { width: 600 }),
    avatar: getImage("/photos/a.jpg", {}, { preset: "avatar" }),
    remote: getImage("https://images.example.com/u/1.png", { width: 300 }),
    logo: getImage("/logo.svg", { width: 300 }),
    sizes: getSizes("/photos/a.jpg", { sizes: "100vw md:50vw" }),
  }
  return `<pre id="urls">${JSON.stringify(urls)}</pre>`
}
