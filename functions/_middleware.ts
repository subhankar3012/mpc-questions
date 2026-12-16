// Cloudflare Pages Edge Middleware
// 1. Enforces 301 Permanent Redirect from www.mpcquestions.com to https://mpcquestions.com
// 2. Prevents Cloudflare Pages from leaking `X-Robots-Tag: noindex` on public indexable routes

const NOINDEX_PREFIXES = [
  "/admin",
  "/secure-mpc-mgmt-",
  "/reset-password",
  "/upload",
  "/syllabus/upload",
  "/donate",
];

export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);

  // Enforce canonical apex domain
  if (url.hostname === "www.mpcquestions.com") {
    url.hostname = "mpcquestions.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 301);
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  const path = url.pathname.toLowerCase();

  const isNoindexRoute = NOINDEX_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(prefix + "/")
  );

  if (isNoindexRoute) {
    headers.set("X-Robots-Tag", "noindex, follow");
  } else if (response.status >= 200 && response.status < 400) {
    headers.delete("X-Robots-Tag");
    headers.delete("x-robots-tag");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
