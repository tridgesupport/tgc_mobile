/** Reads the token (and email) out of a pasted sign-in or reset link; a bare token is accepted too. */
export function parseLink(pasted: string): { token: string; email?: string } {
  const text = pasted.trim();
  const param = (name: string) => {
    const v = text.match(new RegExp(`[?&]${name}=([^&#\\s]+)`))?.[1];
    if (!v) return undefined;
    try { return decodeURIComponent(v.replace(/\+/g, ' ')); } catch { return undefined; }
  };
  return { token: param('token') ?? text, email: param('email') };
}
