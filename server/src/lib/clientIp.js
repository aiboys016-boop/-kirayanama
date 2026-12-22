/**
 * Real visitor IP. On Render every request passes Cloudflare + Render's load
 * balancer, so req.ip is an internal proxy address SHARED by all users. Any
 * per-IP limiter keyed on req.ip would lump every user into one bucket.
 */
export function clientIp(req) {
  const h = req.headers || {};
  const xff = typeof h['x-forwarded-for'] === 'string' ? h['x-forwarded-for'].split(',')[0].trim() : '';
  return h['cf-connecting-ip'] || h['true-client-ip'] || xff || req.ip || 'unknown';
}
