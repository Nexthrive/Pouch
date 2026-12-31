export type Clock = () => number;

const defaultClock: Clock = () => Date.now();

let currentClock: Clock = defaultClock;

/** Return current UTC epoch timestamp in milliseconds. */
export function nowUtcMs(): number {
  return currentClock();
}

export function setClock(clock: Clock): void {
  currentClock = clock;
}

export function resetClock(): void {
  currentClock = defaultClock;
}
