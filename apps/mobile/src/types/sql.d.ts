declare module '*.sql' {
  const content: string;
  export default content;
}

declare module '*.sql?raw' {
  const content: string;
  export default content;
}

interface ImportMeta {
  glob<T>(
    pattern: string,
    options: { query: '?raw'; import: 'default'; eager: true },
  ): Record<string, T>;
}
