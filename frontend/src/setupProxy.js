const { createProxyMiddleware } = require("http-proxy-middleware");

const DJANGO =
  process.env.REACT_APP_PROXY_TARGET || "http://localhost:5000";

const proxy = createProxyMiddleware({
  target: DJANGO,
  changeOrigin: true,
  logLevel: "warn",
});

/** Forward API calls to Django; leave React page navigations alone. */
function shouldProxy(pathname, req) {
  if (pathname.startsWith("/static") || pathname.startsWith("/sockjs-node")) {
    return false;
  }
  if (/\.(js|css|map|ico|png|jpg|jpeg|svg|woff2?|json|txt)$/i.test(pathname)) {
    return false;
  }
  const accept = req.headers.accept || "";
  if (accept.includes("text/html") && !req.headers.authorization) {
    return false;
  }
  return true;
}

module.exports = function (app) {
  app.use((req, res, next) => {
    if (shouldProxy(req.path, req)) {
      return proxy(req, res, next);
    }
    return next();
  });
};
