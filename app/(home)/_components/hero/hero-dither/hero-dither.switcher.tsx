"use client";

import { useSyncExternalStore } from "react";
import { choosePreset, currentPreset, observePreset } from "./hero-dither.selection";
import { heroDitherPresets } from "./presets/presets.config";
import styles from "./hero-dither.module.scss";

/** Off followed by every registered preset, in display order. */
const options = [{ id: "off", label: "Off" }, ...heroDitherPresets.map(({ id, label }) => ({ id, label }))];

/**
 * Floating control for trying the hero dither presets.
 * @returns A labelled radio group of the presets and off.
 */
export function HeroDitherSwitcher() {
  const selected = useSyncExternalStore(observePreset, () => currentPreset()?.id ?? "off", () => "off");

  return (
    <fieldset className={styles.switcher} data-slot="hero-dither-switcher">
      <legend className="sr-only">Hero dither preset</legend>
      <span aria-hidden="true" className={styles.caption}>Dither</span>
      {options.map((option) => (
        <label key={option.id} className={styles.option}>
          <input checked={selected === option.id} className={styles.input} name="hero-dither" onChange={() => { choosePreset(option.id === "off" ? null : option.id); }} type="radio" value={option.id} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
