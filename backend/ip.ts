// Cloudflare overwrites CF-Connecting-IP on every request, so a client cannot spoof it.
function isIp(value: string) {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
  if (v4) return v4.slice(1).every(o => Number(o) <= 255);
  return value.length <= 45 && value.includes(':') && /^[0-9a-f:.]+$/i.test(value);
}
export function clientIp(req: Request): string | null {
  const ip = req.headers.get('cf-connecting-ip')?.trim();
  return ip && isIp(ip) ? ip : null;
}
