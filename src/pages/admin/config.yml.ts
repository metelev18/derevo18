import type { APIRoute } from 'astro';
import { stringify } from 'yaml';
import { buildDecapConfig } from '../../lib/decap-config';

export const GET: APIRoute = () => new Response(stringify(buildDecapConfig()), {
  headers: { 'Content-Type': 'application/yaml; charset=utf-8' },
});
