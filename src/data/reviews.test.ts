import { describe, expect, it } from 'vitest';
import { customerReviews, getCustomerReviewSeo, reviewsSeo } from './reviews';

describe('reviews content', () => {
  it('loads the current reviews and their media lists', () => {
    expect(customerReviews.length).toBeGreaterThan(0);
    expect(customerReviews.every((review) => review.title.trim() && Array.isArray(review.images) && Array.isArray(review.videos))).toBe(true);
  });

  it('uses unique source-compatible routes and local images', () => {
    const routes = customerReviews.map((review) => review.route);
    const images = customerReviews.flatMap((review) => [review.cover, ...review.images]);
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.every((route) => (route.startsWith('/rewies/tpost/') || route.startsWith('/tpost/')) && route.endsWith('/'))).toBe(true);
    expect(images.every((image) => image.startsWith('/media/'))).toBe(true);
    expect(JSON.stringify(customerReviews)).not.toContain('tildacdn.com');
  });

  it('keeps video embeds scoped and defines metadata', () => {
    const videos = customerReviews.flatMap((review) => review.videos);
    expect(videos.every((video) => video.startsWith('https://kinescope.io/embed/'))).toBe(true);
    expect(reviewsSeo.canonicalPath).toBe('/rewies/');
    expect(getCustomerReviewSeo(customerReviews[0]!).canonicalPath).toBe(customerReviews[0]!.route);
  });
});
