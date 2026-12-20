const SAVED =
  '<pre class="shiki nord" style="background-color:#2e3440ff;color:#d8dee9ff;--shiki-dark:#d8dee9" tabindex="0"><code><span class="line"><span style="color:#81A1C1">const</span><span style="color:#D8DEE9FF"> a </span><span style="color:#81A1C1">=</span><span style="color:#B48EAD"> 1</span></span></code></pre>'

export const shikiBlock = ({ language }: { language: string }): string | undefined =>
  language === "shiki" ? SAVED : undefined
