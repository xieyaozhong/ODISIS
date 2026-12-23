"use client";

import { useEffect, useRef, useState } from "react";

import { ConfirmButton } from "./ConfirmButton";
import { Icon } from "./icons";
import { OPEN_GUIDE_EVENT } from "./OnboardingGuide";
import styles from "./VoyageMenu.module.css";

type Props = {
  theatreOn: boolean;
  onTheatre: () => void;
  onCodex: () => void;
  onHome: () => void;
  onRestart: () => void;
};

/** Everything that is not the story itself, behind one button in the corner. */
export function VoyageMenu({ theatreOn, onTheatre, onCodex, onHome, onRestart }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const pick = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className={styles.menu} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="voyage-menu"
        aria-label={open ? "關閉選單" : "開啟選單"}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name={open ? "close" : "menu"} />
      </button>
      {open ? (
        <div className={styles.panel} id="voyage-menu">
          <button type="button" className={styles.item} onClick={pick(onCodex)}>
            航海誌
            <small>結局、船員、試煉與玩法</small>
          </button>
          <button
            type="button"
            className={styles.item}
            onClick={pick(() => window.dispatchEvent(new Event(OPEN_GUIDE_EVENT)))}
          >
            航海教學
            <small>重看三值與選擇的說明</small>
          </button>
          <button type="button" className={styles.item} aria-pressed={theatreOn} onClick={onTheatre}>
            演出：{theatreOn ? "開" : "關"}
            <small>選擇後的剪影動畫與畫中的浪火</small>
          </button>
          <button type="button" className={styles.item} onClick={pick(onHome)}>
            回到首頁
            <small>航程會保留，隨時可以繼續</small>
          </button>
          <div className={styles.restart}>
            <ConfirmButton
              className={styles.item}
              question="目前的航程會清空，圖鑑不受影響。"
              confirmLabel="重新啟航"
              onConfirm={pick(onRestart)}
            >
              重新啟航
            </ConfirmButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
