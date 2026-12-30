const headers = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
];

/** The Windows app needs only the files the server really uses ("standalone"); everything else builds as usual. */
export default {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers }],
  ...(process.env.STANDALONE ? { output: "standalone", outputFileTracingRoot: import.meta.dirname } : {}),
};
