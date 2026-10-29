// Cloudflare Pages Edge Middleware
// Enforces 301 Permanent Redirect from www.mpcquestions.com to https://mpcquestions.com

export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);

  // If visited via www.mpcquestions.com, immediately 301 redirect to apex domain
  if (url.hostname === "www.mpcquestions.com") {
    url.hostname = "mpcquestions.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 301);
  }

  return context.next();
};
