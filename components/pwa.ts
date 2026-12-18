// Installable app + offline play. The service worker itself is generated at
// build time (scripts/build-sw.mjs) with the exact list of exported files.

import { useCallback, useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function registerServiceWorker(assetBase: string) {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register(`${assetBase}/sw.js`, { scope: `${assetBase}/` }).catch(() => undefined);
  };
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(register, { timeout: 4000 });
  else setTimeout(register, 1500);
}

export type InstallState = {
  /** Show an install entry point (native prompt, or iOS instructions). */
  available: boolean;
  canPrompt: boolean;
  ios: boolean;
  standalone: boolean;
  prompt: () => void;
};

export function useInstallPrompt(): InstallState {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setStandalone(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
    const detect = window.setTimeout(() => {
      setStandalone(
        window.matchMedia("(display-mode: standalone)").matches || navigatorWithStandalone.standalone === true,
      );
      setIos(
        /iphone|ipad|ipod/i.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
      );
    }, 0);
    return () => {
      window.clearTimeout(detect);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const prompt = useCallback(() => {
    if (!deferred) return;
    void deferred.prompt();
    void deferred.userChoice.finally(() => setDeferred(null));
  }, [deferred]);

  return {
    available: !standalone && (Boolean(deferred) || ios),
    canPrompt: Boolean(deferred),
    ios,
    standalone,
    prompt,
  };
}
