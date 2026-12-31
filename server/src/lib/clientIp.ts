import type { Request } from "express";
import { ipKeyGenerator } from "express-rate-limit";

/**
 * The visitor's address. Railway says its edge always overwrites X-Real-IP,
 * while its number of proxy hops isn't documented, so prefer that header there
 * (Railway sets RAILWAY_ENVIRONMENT_NAME itself). Anywhere else a visitor could
 * forge the header, so use Express's own answer, governed by "trust proxy".
 */
export function clientIp(req: Request): string {
  if (process.env.RAILWAY_ENVIRONMENT_NAME !== undefined) {
    const realIp = req.get("x-real-ip");
    if (realIp) return realIp;
  }
  return req.ip ?? "unknown";
}

/** Rate-limit key; groups an IPv6 visitor's whole network as one. */
export function clientKey(req: Request): string {
  return ipKeyGenerator(clientIp(req));
}
