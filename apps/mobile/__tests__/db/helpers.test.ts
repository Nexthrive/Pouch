import { afterEach, describe, expect, it } from 'vitest';

import { nowUtcMs, resetClock, setClock } from '../../src/lib/clock';
import { generateUuid, resetUuidGenerator, setUuidGenerator } from '../../src/lib/uuid';

describe('clock and uuid helpers', () => {
  afterEach(() => {
    resetClock();
    resetUuidGenerator();
  });

  it('returns UTC epoch milliseconds and supports overriding in tests', () => {
    const before = Date.now();
    const actual = nowUtcMs();
    const after = Date.now();
    expect(actual).toBeGreaterThanOrEqual(before);
    expect(actual).toBeLessThanOrEqual(after);

    setClock(() => 1700000000123);
    expect(nowUtcMs()).toBe(1700000000123);

    resetClock();
    expect(nowUtcMs()).toBeGreaterThanOrEqual(before);
  });

  it('generates UUIDs and supports overriding in tests', () => {
    const realUuid = generateUuid();
    expect(realUuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

    setUuidGenerator(() => '00000000-0000-4000-8000-000000000001');
    expect(generateUuid()).toBe('00000000-0000-4000-8000-000000000001');

    resetUuidGenerator();
    expect(generateUuid()).not.toBe('00000000-0000-4000-8000-000000000001');
  });
});
