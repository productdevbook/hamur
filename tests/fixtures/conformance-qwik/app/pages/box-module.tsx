import { component$ } from "@qwik.dev/core"
import styles from "./box.module.css"

export default component$(() => (
  <main>
    <h1 class={styles.box}>Box module</h1>
  </main>
))
