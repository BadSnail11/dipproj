"use client";

import { SourceSection, StorageSection } from "./StandSection";
import { ThresholdSection } from "./ThresholdSection";
import styles from "./Config.module.css";

export function ConfigPage() {
  return (
    <div className={styles.page}>
      <div className={styles.sheet}>
        <header className={styles.intro}>
          <h1>Конфигурация</h1>
          <p>
            Чтобы картой можно было пользоваться, задаются источник трасс,
            пороги нарушений и срок хранения.
          </p>
        </header>
        <ol className={styles.steps}>
          <li>
            <SourceSection />
          </li>
          <li>
            <ThresholdSection />
          </li>
          <li>
            <StorageSection />
          </li>
        </ol>
      </div>
    </div>
  );
}
