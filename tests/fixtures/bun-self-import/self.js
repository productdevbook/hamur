import { answer } from "./self.js"

function answer1() {
  return 42
}

export { answer1 as answer }

document.body.dataset.answer = String(answer())
