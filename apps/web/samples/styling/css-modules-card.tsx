import styles, { card } from "./card.module.css"

export default function Card() {
  return (
    <section className={card}>
      <h2 className={styles["card-title"]}>Title</h2>
    </section>
  )
}
