const PASSTHROUGH_RE =
  /^(?:@|https?:\/\/|[a-zA-Z]:[\\/]|[.]{1,2}(?:[\\/]|$)|[\\/])/;

/** Map a bare item name to the @kira-kit namespace; pass through addresses. */
export function toItemAddress(name: string): string {
  return PASSTHROUGH_RE.test(name) ? name : `@kira-kit/${name}`;
}
