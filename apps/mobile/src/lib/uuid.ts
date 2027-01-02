export type UuidGenerator = () => string;

const defaultUuidGenerator: UuidGenerator = () => {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  throw new Error('UUID generator is not configured for this runtime');
};

let currentUuidGenerator: UuidGenerator = defaultUuidGenerator;

export function generateUuid(): string {
  return currentUuidGenerator();
}

export function setUuidGenerator(generator: UuidGenerator): void {
  currentUuidGenerator = generator;
}

export function resetUuidGenerator(): void {
  currentUuidGenerator = defaultUuidGenerator;
}
