import type { APIRoute, GetStaticPaths } from 'astro';
import { readdir, readFile } from 'node:fs/promises';

const distribution = new URL('./', import.meta.resolve('decap-cms'));
const assetName = /^(?:(?:\d+\.)?decap-cms\.js|decap-cms\.js\.LICENSE\.txt|[a-f0-9]+\.wasm)$/;

export const getStaticPaths: GetStaticPaths = async () => {
  const files = await readdir(distribution);
  return files.filter(file => assetName.test(file)).map(asset => ({ params: { asset } }));
};

export const GET: APIRoute = async ({ params }) => {
  const asset = params.asset;
  if (!asset || !assetName.test(asset)) return new Response(null, { status: 404 });
  const content = await readFile(new URL(asset, distribution));
  const type = asset.endsWith('.wasm') ? 'application/wasm'
    : asset.endsWith('.txt') ? 'text/plain' : 'text/javascript';
  return new Response(new Uint8Array(content), { headers: { 'Content-Type': type } });
};
