"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./ConfirmButton.module.css";

type Props = {
  children: ReactNode;
  /** What is about to be lost, asked before anything happens. */
  question: string;
  confirmLabel: string;
  className?: string;
  onConfirm: () => void;
};

/** A button for something that cannot be undone: it asks first, in place. */
export function ConfirmButton({ children, question, confirmLabel, className, onConfirm }: Props) {
  const [asking, setAsking] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (asking) keepRef.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }
  return (
    <span className={styles.ask} role="group" aria-label={question}>
      <span className={styles.question}>{question}</span>
      <button type="button" className={styles.yes} onClick={onConfirm}>
        {confirmLabel}
      </button>
      <button ref={keepRef} type="button" className={styles.no} onClick={() => setAsking(false)}>
        取消
      </button>
    </span>
  );
}
