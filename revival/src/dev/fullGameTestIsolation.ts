/** Development routes must never touch the normal player save key. */
export function shouldReadPlayerSave(devConsumableBench: boolean, devFullGameTest: boolean): boolean {
  return !devConsumableBench && !devFullGameTest;
}
