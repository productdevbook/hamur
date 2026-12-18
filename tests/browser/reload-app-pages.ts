import { pagePath, type ModuleLibrary } from "../conformance/module-runner.ts"
import { angularPage } from "./angular-page.ts"

export const RELOAD_APP_TITLE = "Cart handover"

const ADD = "{ persistState: true }"

/** A page with `useState("cart")` and three buttons: add milk, reload now with the state, and call `reloadApp` twice. The source holds no template literal. */
function source(library: ModuleLibrary): string {
  if (library === "angular") {
    return angularPage({
      imports: [`import { injectState } from "@hamur/adapter-angular";`, `import { reloadApp } from "hamur/app";`],
      template: `<main><h1>${RELOAD_APP_TITLE}</h1><p data-cart="value">{{ "cart: " + cart() }}</p><button type="button" (click)="cart.set('milk')">Add milk</button><button type="button" (click)="reload()">Reload now</button><button type="button" (click)="twice()">Reload twice</button></main>`,
      body: [
        `readonly cart = injectState("cart", () => "empty");`,
        `reload(): void { void reloadApp({ persistState: true, force: true }); }`,
        `twice(): void { reloadApp(${ADD}); reloadApp(${ADD}); }`,
      ],
    })
  }
  if (library === "html") {
    return [
      `import { rerunOnHydrate, useApp, useState } from "@hamur/adapter-html";`,
      `import { reloadApp } from "hamur/app";`,
      ``,
      `export default function Page(): string {`,
      `  rerunOnHydrate();`,
      `  const cart = useState("cart", () => "empty");`,
      `  if (typeof window !== "undefined") {`,
      `    const paint = () => {`,
      `      const target = document.querySelector('[data-cart="value"]');`,
      `      if (target) target.textContent = "cart: " + cart.value;`,
      `    };`,
      `    useApp().state.subscribe("cart", paint);`,
      `    queueMicrotask(paint);`,
      `    if (!(window as { __cartBound?: boolean }).__cartBound) {`,
      `      (window as { __cartBound?: boolean }).__cartBound = true;`,
      `      document.addEventListener("click", (event) => {`,
      `        const hit = (name: string) => event.target instanceof Element && event.target.closest('[data-cart="' + name + '"]');`,
      `        if (hit("add")) cart.value = "milk";`,
      `        if (hit("reload")) reloadApp({ persistState: true, force: true });`,
      `        if (hit("twice")) { reloadApp(${ADD}); reloadApp(${ADD}); }`,
      `      });`,
      `    }`,
      `  }`,
      `  return "<main><h1>${RELOAD_APP_TITLE}</h1><p data-cart=\\"value\\">cart: " + cart.value + "</p><button type=\\"button\\" data-cart=\\"add\\">Add milk</button><button type=\\"button\\" data-cart=\\"reload\\">Reload now</button><button type=\\"button\\" data-cart=\\"twice\\">Reload twice</button></main>";`,
      `}`,
      ``,
    ].join("\n")
  }
  if (library === "vue") {
    return [
      `<script setup lang="ts">`,
      `import { useState } from "@hamur/adapter-vue";`,
      `import { reloadApp } from "hamur/app";`,
      ``,
      `const cart = useState("cart", () => "empty");`,
      `const add = () => { cart.value = "milk"; };`,
      `const reload = () => void reloadApp({ persistState: true, force: true });`,
      `const twice = () => { reloadApp(${ADD}); reloadApp(${ADD}); };`,
      `</script>`,
      ``,
      `<template>`,
      `  <main>`,
      `    <h1>${RELOAD_APP_TITLE}</h1>`,
      `    <p data-cart="value">{{ "cart: " + cart }}</p>`,
      `    <button type="button" @click="add()">Add milk</button>`,
      `    <button type="button" @click="reload()">Reload now</button>`,
      `    <button type="button" @click="twice()">Reload twice</button>`,
      `  </main>`,
      `</template>`,
      ``,
    ].join("\n")
  }
  if (library === "svelte") {
    return [
      `<script lang="ts">`,
      `  import { useState } from "@hamur/adapter-svelte";`,
      `  import { reloadApp } from "hamur/app";`,
      ``,
      `  const cart = useState("cart", () => "empty");`,
      `</script>`,
      ``,
      `<main>`,
      `  <h1>${RELOAD_APP_TITLE}</h1>`,
      `  <p data-cart="value">{"cart: " + cart.value}</p>`,
      `  <button type="button" onclick={() => (cart.value = "milk")}>Add milk</button>`,
      `  <button type="button" onclick={() => void reloadApp({ persistState: true, force: true })}>Reload now</button>`,
      `  <button type="button" onclick={() => { reloadApp(${ADD}); reloadApp(${ADD}); }}>Reload twice</button>`,
      `</main>`,
      ``,
    ].join("\n")
  }
  const tuple =
    library === "solid"
      ? `const [cart, setCart] = useState("cart", () => "empty");`
      : `const [cart, setCart] = useState("cart", "empty");`
  const value = library === "solid" ? "cart()" : "cart"
  return [
    `import { useState } from "@hamur/adapter-${library}";`,
    `import { reloadApp } from "hamur/app";`,
    ``,
    `export default function Page() {`,
    `  ${tuple}`,
    `  return (`,
    `    <main>`,
    `      <h1>${RELOAD_APP_TITLE}</h1>`,
    `      <p data-cart="value">{"cart: " + ${value}}</p>`,
    `      <button type="button" onClick={() => setCart("milk")}>Add milk</button>`,
    `      <button type="button" onClick={() => void reloadApp({ persistState: true, force: true })}>Reload now</button>`,
    `      <button type="button" onClick={() => { reloadApp(${ADD}); reloadApp(${ADD}); }}>Reload twice</button>`,
    `    </main>`,
    `  );`,
    `}`,
    ``,
  ].join("\n")
}

export const reloadAppPage = (library: ModuleLibrary): Record<string, string> =>
  library === "qwik" ? {} : { [pagePath(library, "reload-state")]: source(library) }
