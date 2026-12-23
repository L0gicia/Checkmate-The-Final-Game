/** A solo encounter needs a working local engine before its live board is interactive. */
export function canBeginEncounter(engineReady: boolean, saveInvalid: boolean): boolean {
  return engineReady && !saveInvalid;
}
