export function assertBigInt(
  value: unknown,
  createError: (message: string) => Error,
): asserts value is bigint {
  if (typeof value !== 'bigint') {
    const received = value === null ? 'null' : typeof value;
    throw createError(`Expected bigint amount, received ${received}`);
  }
}
