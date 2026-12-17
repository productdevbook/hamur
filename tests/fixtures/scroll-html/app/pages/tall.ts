import { useHead } from "@hamur/adapter-html"

const RECORD_FRAMES = `window.__frames = [];
const tick = () => {
  __frames.push({ y: scrollY, height: document.documentElement.scrollHeight, view: innerHeight });
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);`

export default function Tall(): string {
  useHead({ title: "Tall", script: [{ innerHTML: RECORD_FRAMES }] })
  return '<h1>Tall</h1><img src="/api/slow-image" alt="" width="1" height="1"><div style="height: 3000px"></div>'
}
