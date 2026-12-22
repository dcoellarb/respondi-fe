import { useSyncExternalStore } from "react";

/**
 * Hide Instagram connect from the public while the instagram_manage_messages
 * permission is pending approval from Meta. Flip to `false` to re-enable.
 *
 * Opening any page with `?preview=instagram` turns it on in that browser
 * (remembered in localStorage) for testers and the App Review screencast;
 * `?preview=off` turns it back off.
 */
export const INSTAGRAM_COMING_SOON = false;

const STORAGE_KEY = "respondi:preview-instagram";

function readPreview(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get("preview");
    if (param === "instagram") window.localStorage.setItem(STORAGE_KEY, "1");
    if (param === "off") window.localStorage.removeItem(STORAGE_KEY);
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const noSubscribe = () => () => {};

/** Whether the Instagram connect flow should be shown to this visitor. */
export function useInstagramAvailable(): boolean {
  const preview = useSyncExternalStore(noSubscribe, readPreview, () => false);
  return !INSTAGRAM_COMING_SOON || preview;
}
