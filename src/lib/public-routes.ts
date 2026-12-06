const EXACT_PATHS = new Set(["/"]);

const PREFIXES = [
  "/pricing",
  "/gallery",
  "/samples",
  "/preview",
  "/p",
  "/sign-in",
  "/sign-up",
  "/api/inngest",
];

export function isPublicPath(pathname: string) {
  if (EXACT_PATHS.has(pathname)) return true;
  if (PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true;
  }
  if (pathname.startsWith("/_next") || pathname.startsWith("/__clerk")) return true;
  if (/\.(?:svg|png|jpe?g|gif|webp|ico|css|js|map|txt|woff2?|ttf)$/i.test(pathname)) return true;
  return false;
}
