import { defineOgTemplate, html } from "@hamur/og-image/template"

export default defineOgTemplate(
  (props: { title: string; author?: string }, { site }) => html`
  <div style="display:flex;flex-direction:column;justify-content:space-between;width:100%;height:100%;padding:72px;background:#0b1020;color:#fff;font-family:Inter,sans-serif">
    <h1 style="font-size:72px;margin:0">${props.title}</h1>
    <p style="font-size:32px;margin:0">${props.author ? html`${props.author} · ` : ""}${site.name}</p>
  </div>`,
)
