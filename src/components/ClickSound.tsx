"use client";

import { useEffect } from "react";
import { playClick, prepareSound, unlockSound } from "@/lib/clickSound";

const CLICKABLE = "button:enabled, a[href], input[type=checkbox]:enabled, input[type=radio]:enabled, select:enabled, summary";
const UNLOCK_EVENTS = ["pointerdown", "mousedown", "touchend", "keydown", "click"] as const;

/** Anything inside an element marked data-silent, such as the dashboard's main area, makes no sound. */
const isClickable = (target: EventTarget | null) =>
  target instanceof Element && target.closest(CLICKABLE) !== null && target.closest("[data-silent]") === null;

/** Plays the tick for buttons and links on the home page, login pages and dashboard sidebar. */
export default function ClickSound() {
  useEffect(() => {
    prepareSound();
    let playedOnPress = false;
    // A mouse ticks as the button goes down, which feels instant. Waiting for the click would tick on release.
    const onMouseDown = (e: PointerEvent) => {
      playedOnPress = e.pointerType === "mouse" && e.button === 0 && isClickable(e.target);
      if (playedOnPress) playClick();
    };
    // Touch and keyboard presses tick here. Clicks made by code (such as a file download) stay silent.
    const onClick = (e: MouseEvent) => {
      if (e.isTrusted && !playedOnPress && isClickable(e.target)) playClick();
      playedOnPress = false;
    };
    // Capture phase: runs before a page change can remove the button. Unlocking comes first.
    UNLOCK_EVENTS.forEach((name) => document.addEventListener(name, unlockSound, true));
    document.addEventListener("pointerdown", onMouseDown, true);
    document.addEventListener("click", onClick, true);
    return () => {
      UNLOCK_EVENTS.forEach((name) => document.removeEventListener(name, unlockSound, true));
      document.removeEventListener("pointerdown", onMouseDown, true);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
