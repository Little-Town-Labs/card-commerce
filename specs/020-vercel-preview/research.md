# Research · Private Vercel preview

Checked 2026-12-25. Confirm platform settings again before remote use.

- [Custom server](https://nextjs.org/docs/pages/guides/custom-server),
  [API routes](https://nextjs.org/docs/pages/building-your-application/routing/api-routes)
  and [tracing](https://nextjs.org/docs/app/api-reference/config/next-config-js/output).
  The loopback server and private Docker socket do not provide a function
  entry point. Run the Node adapter through a Pages API catch-all, disable
  Next's body parser and trace from the repository root. Native dependencies
  can use [serverExternalPackages](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages).
  Check for properties added by the installed Next request resolver.
- [Monorepos](https://vercel.com/docs/monorepos),
  [upload exclusions](https://vercel.com/docs/deployments/vercel-ignore),
  [package managers](https://vercel.com/docs/package-managers) and
  [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
  Build with the web project root and include external workspace packages.
  Pin the tool version explicitly and check the actual clean install.
- [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables)
  and [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication).
  Require the exact generated deployment host and preview target. Require
  an operator check that platform protection covers the whole deployment.
  A server-side configuration value alone cannot prove access protection.
- [Function limits](https://vercel.com/docs/functions/limitations).
  The ordinary response ceiling is 4.5 MB. Keep the existing small inbound
  limits and stream large exports. Local chunking tests cannot establish
  delivery through a remote CDN.
- [Neon roles](https://neon.com/docs/manage/roles),
  [pooling](https://neon.com/docs/connect/connection-pooling),
  [transport](https://neon.com/docs/connect/connect-securely) and
  [PostgreSQL RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).
  Use a dedicated SQL-created runtime role and separate installer. Default
  elevated roles are unsuitable. Keep settings local to each transaction.
  FORCE RLS requires narrow non-login definer roles for lookup before a tenant
  has been selected. Test with a non-superuser installer.

R01 identified Next's catch-all query key, redirects during protected
offline cache priming, the owner's active-only invariant, non-owner-only
reentry and pre-tenant routing. Include these cases in local verification.
