/** Where to go after signing in: only pages of the app, never another site. */
export function safeNext(value: string | null | undefined): string {
  return value && /^\/app(\/[\w/-]*)?$/.test(value) ? value : "/app";
}
