import styles from "./note.module.css"
import "./note.css"

export default function Note() {
  return (
    <p id="note" className={`note ${styles.tag}`}>
      HAMUR_NOTE_MARKER
    </p>
  )
}
