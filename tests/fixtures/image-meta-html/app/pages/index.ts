import hero from "../hero.png?meta"
import photo from "../photo.jpg?meta"
import url from "../hero.png"

export default function Home(): string {
  return `<pre id="meta">${JSON.stringify({ hero, photo, same: hero.src === url })}</pre>`
}
