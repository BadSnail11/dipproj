import styles from "./Map.module.css";

export function MapLegend() {
  return (
    <div className={styles.legend} aria-label="Легенда состояний">
      <span>
        <i className={styles.dot} style={{ background: "var(--state-ok)" }} />
        норма
      </span>
      <span>
        <i className={styles.dot} style={{ background: "var(--state-warn)" }} />
        предупреждение
      </span>
      <span>
        <i className={styles.dot} style={{ background: "var(--state-bad)" }} />
        нарушение порога
      </span>
      <span>кольцо — состояние, rate при наведении</span>
      <span>ребро: вызовы · p95 · доля ошибок</span>
    </div>
  );
}
