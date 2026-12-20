import { describe, expect, it } from 'vitest';
import { getMaterialArticleSeo, materialArticles, materialsSeo } from './materials';

describe('materials content', () => {
  it('loads the current articles and their content blocks', () => {
    expect(materialArticles.length).toBeGreaterThan(0);
    expect(materialArticles.every((article) => article.title.trim() && Array.isArray(article.blocks))).toBe(true);
  });

  it('uses unique source-compatible routes and local images', () => {
    const routes = materialArticles.map((article) => article.route);
    const images = materialArticles.flatMap((article) => [
      article.cover,
      ...article.blocks.filter((block) => block.type === 'image').map((block) => block.src),
    ]);
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.every((route) => route.startsWith('/material/tpost/') && route.endsWith('/'))).toBe(true);
    expect(images.every((image) => image.startsWith('/media/'))).toBe(true);
    expect(JSON.stringify(materialArticles)).not.toContain('tildacdn.com');
  });

  it('defines list and article metadata', () => {
    expect(materialsSeo.canonicalPath).toBe('/material/');
    expect(materialArticles.every((article) => article.description.trim().length > 0)).toBe(true);
    expect(getMaterialArticleSeo(materialArticles[0]!).canonicalPath).toBe(materialArticles[0]!.route);
  });
});
