/**
 * Minimal PagesFunction signature for Cloudflare Pages Functions.
 * The real type lives in workers-types but isn't globally resolvable here.
 */
export type PagesFunction<TEnv = unknown> = (context: {
  request: Request;
  env: TEnv;
  context: ExecutionContext;
}) => Response | Promise<Response>;
