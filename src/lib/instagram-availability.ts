import { useSyncExternalStore } from "react";

/**
 * Hide Instagram and Messenger connect from the public while Meta reviews the
 * messaging permissions (until then only people with a role on the Meta app
 * get replies). Flip to `false` to re-enable each channel.
 *
 * Opening any page with `?preview=meta` (or `instagram` / `messenger`) turns
 * both on in that browser (remembered in localStorage) for testers and the
 * App Review screencast; `?preview=off` turns it back off.
 */
export const INSTAGRAM_COMING_SOON = true;
export const MESSENGER_COMING_SOON = true;

const STORAGE_KEY = "respondi:preview-instagram";
const PREVIEW_VALUES = new Set(["meta", "instagram", "messenger"]);

function readPreview(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get("preview");
    if (param && PREVIEW_VALUES.has(param)) {
      window.localStorage.setItem(STORAGE_KEY, "1");
    }
    if (param === "off") window.localStorage.removeItem(STORAGE_KEY);
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const noSubscribe = () => () => {};

function usePreview(): boolean {
  return useSyncExternalStore(noSubscribe, readPreview, () => false);
}

/** Whether the Instagram connect flow should be shown to this visitor. */
export function useInstagramAvailable(): boolean {
  const preview = usePreview();
  return !INSTAGRAM_COMING_SOON || preview;
}

/** Whether the Messenger connect flow should be shown to this visitor. */
export function useMessengerAvailable(): boolean {
  const preview = usePreview();
  return !MESSENGER_COMING_SOON || preview;
}
