import { defineOgTemplate, html } from "../template.ts"

export interface DefaultProps {
  title?: string
  description?: string
}

export default defineOgTemplate((props: DefaultProps, { site }) => {
  const description = props.description ?? site.description
  return html`<div style="box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;width:100%;height:100%;padding:80px;background:#f8fafc;color:#0f172a;font-family:system-ui,sans-serif;position:relative">
  <h1 style="margin:0;font-size:72px;font-weight:700;line-height:1.1">${props.title ?? site.name ?? ""}</h1>
  ${description ? html`<p style="margin:32px 0 0;font-size:32px;line-height:1.4;color:#475569">${description}</p>` : ""}
  ${site.name ? html`<span style="position:absolute;right:80px;bottom:56px;font-size:28px;font-weight:600;color:#334155">${site.name}</span>` : ""}
</div>`
})
