export function sqlStringList(values: ReadonlyArray<string>): string {
  return values.map((value) => `'${value.replaceAll("'", "''")}'`).join(', ');
}
