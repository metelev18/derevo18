import { expect, test } from '@playwright/test';
import { houseProjects, saunaProjects } from '../src/data/catalog';
import { portfolioProjects } from '../src/data/portfolio';
import { homeContent } from '../src/data/home';
import { newsArticles } from '../src/data/news';
import { materialArticles } from '../src/data/materials';
import { customerReviews } from '../src/data/reviews';

test('all content cards preserve the full image and fill their existing frames', async ({ page }) => {
  const sections = [
    { route: '/', selectors: ['.project-card__image', '.portfolio-card', '.feed-card__image'] },
    { route: '/catalog-house/', selectors: ['.catalog-card__image'] },
    { route: '/catalog-sauna/', selectors: ['.catalog-card__image'] },
    { route: '/portfolio/', selectors: ['.portfolio-list-card figure'] },
    { route: '/news/', selectors: ['.news-card figure'] },
    { route: '/rewies/', selectors: ['.review-card figure'] },
    { route: '/material/', selectors: ['.material-card figure'] },
  ];
  for (const section of sections) {
    await page.goto(section.route);
    for (const selector of section.selectors) {
      const frame = page.locator(selector).first();
      await frame.scrollIntoViewIfNeeded();
      const foreground = frame.locator('.fitted-image__foreground');
      const backdrop = frame.locator('.fitted-image__backdrop');
      await expect(foreground).toHaveCSS('object-fit', 'contain');
      await expect.poll(() => foreground.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await expect(backdrop).toHaveAttribute('src', (await foreground.getAttribute('src'))!);
      await expect(backdrop).toHaveAttribute('aria-hidden', 'true');
      await expect(backdrop).toHaveCSS('object-fit', 'cover');
      await expect(backdrop).toHaveCSS('filter', /blur\(/);
      const bounds = await foreground.evaluate(img => {
        const image = img.getBoundingClientRect();
        const wrapper = img.parentElement!.getBoundingClientRect();
        return { width: image.width, height: image.height, frameWidth: wrapper.width, frameHeight: wrapper.height };
      });
      expect(bounds.frameWidth).toBeGreaterThan(50);
      expect(bounds.frameHeight).toBeGreaterThan(50);
      expect(Math.abs(bounds.width - bounds.frameWidth)).toBeLessThan(1);
      expect(Math.abs(bounds.height - bounds.frameHeight)).toBeLessThan(1);
      await frame.hover();
      await expect(foreground).toHaveCSS('transform', 'none');
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test('portfolio plans use a neutral background in the gallery and thumbnails', async ({ page }) => {
  const project = portfolioProjects.find(item => item.floorPlans?.length)!;
  const images = [...new Set([...project.images, ...project.floorPlans!])];
  await page.goto(project.route);
  await page.waitForFunction(() => !document.querySelector('.portfolio-viewer')?.closest('astro-island')?.hasAttribute('ssr'));
  const index = images.indexOf(project.floorPlans![0]!);
  const thumbnail = page.getByRole('button', { name: `Показать фотографию ${index + 1}`, exact: true });
  await thumbnail.click();
  const stage = page.locator('.portfolio-viewer__stage');
  await expect(stage.locator('.fitted-image__foreground')).toHaveAttribute('src', project.floorPlans![0]!);
  await expect(stage.locator('.fitted-image--neutral')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(stage.locator('.fitted-image__backdrop')).toHaveCount(0);
  await expect(thumbnail.locator('.fitted-image__backdrop')).toHaveCount(0);
  await expect(page.locator('.portfolio-viewer__thumbs button')).toHaveCount(images.length);
});

test('portrait images in articles and reviews keep their natural proportions without height limits', async ({ page }) => {
  const news = newsArticles.find(article => article.blocks.some(block => block.type === 'image'))!;
  const material = materialArticles.find(article => article.blocks.some(block => block.type === 'image'))!;
  const review = customerReviews.find(article => article.images.length)!;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="900"><rect width="300" height="900" fill="#9ac94c"/></svg>';
  const cases = [
    { route: news.route, selector: '.news-article__content figure img', src: news.blocks.find(block => block.type === 'image')!.src },
    { route: material.route, selector: '.material-article__content figure img', src: material.blocks.find(block => block.type === 'image')!.src },
    { route: review.route, selector: '.review-article__content figure img', src: review.images[0]! },
    { route: review.route, selector: '.review-article__cover', src: review.cover },
  ];
  for (const item of cases) {
    await page.route(`**${item.src}`, route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
    await page.goto(item.route, { waitUntil: 'domcontentloaded' });
    const img = page.locator(item.selector).first();
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalHeight)).toBe(900);
    const size = await img.evaluate((el: HTMLImageElement) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height, ratio: el.naturalHeight / el.naturalWidth };
    });
    expect(Math.abs(size.height - size.width * size.ratio)).toBeLessThan(1);
    await expect(img).toHaveCSS('max-height', 'none');
    await page.unroute(`**${item.src}`);
  }
});

test('catalog photographs remain whole with a backdrop while plans use a neutral background', async ({ page }) => {
  for (const project of [houseProjects.find(p => p.slug === 'dubrava')!, saunaProjects.find(p => p.slug === 'banya-s-hozblokom')!]) {
    await page.goto(project.route);
    await page.waitForFunction(() => !document.querySelector('.project-gallery')?.closest('astro-island')?.hasAttribute('ssr'));
    const gallery = page.locator('.project-showcase .project-gallery');
    expect(await gallery.locator('.fitted-image__foreground').first().evaluate(img => getComputedStyle(img).objectFit)).toBe('contain');
    await expect(gallery.locator('.project-gallery__stage .fitted-image__backdrop')).toHaveAttribute('src', project.gallery[0]!);
    await gallery.locator('.project-gallery__thumbs button').last().click();
    await expect(gallery.locator('.project-gallery__stage .fitted-image__foreground')).toHaveAttribute('src', project.floorPlans![0]!);
    await expect(gallery.locator('.project-gallery__stage .fitted-image__backdrop')).toHaveCount(0);
    await expect(gallery.locator('.project-gallery__stage .fitted-image--neutral')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    expect(await gallery.locator('img').first().evaluate(img => getComputedStyle(img).objectFit)).toBe('contain');
    await gallery.getByRole('button', { name: 'Открыть фотографию на весь экран' }).click();
    await expect(page.getByRole('dialog').getByRole('img')).toHaveAttribute('src', project.floorPlans![0]!);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('portrait portfolio photographs fit and can be viewed fullscreen', async ({ page }) => {
  const project = portfolioProjects.find(p => p.id === '505135063642')!;
  await page.goto(project.route);
  await page.waitForFunction(() => !document.querySelector('.portfolio-viewer')?.closest('astro-island')?.hasAttribute('ssr'));
  await page.getByRole('button', { name: 'Показать фотографию 7', exact: true }).click();
  const img = page.locator('.portfolio-viewer__stage .fitted-image__foreground');
  await expect(page.locator('.portfolio-viewer__stage .fitted-image__backdrop')).toHaveAttribute('src', project.images[6]!);
  await expect(img).toHaveJSProperty('complete', true);
  const size = await img.evaluate(el => {
    const stage = el.closest('.portfolio-viewer__stage')!.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    return { height: rect.height, stageHeight: stage.height, fit: getComputedStyle(el).objectFit };
  });
  expect(size.height).toBeLessThanOrEqual(size.stageHeight + 1);
  expect(size.fit).toBe('contain');
  await page.getByRole('button', { name: 'Открыть фотографию на весь экран' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('img')).toHaveAttribute('src', project.images[6]!);
  await expect(dialog.locator('.fitted-image__backdrop')).toHaveCount(0);
  await expect(dialog.getByRole('img')).toHaveCSS('object-fit', 'contain');
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('img')).toHaveAttribute('src', project.images[7]!);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('homepage stays at the top and loads the map only on request', async ({ page }) => {
  await page.route('**/map-widget/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Карта</p>' }));
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.leadFormsReady === 'true');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await expect(page.locator('iframe[title="ДревМастер на карте"]')).toHaveCount(0);
  const covers = await page.locator('.portfolio-card .fitted-image__foreground').evaluateAll(images => images.map(img => img.getAttribute('src')));
  expect(covers).toEqual(homeContent.portfolio.map(item => item.image));
  expect(new Set(covers).size).toBe(covers.length);
  await page.locator('#contacts').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !document.querySelector('#contacts')?.closest('astro-island')?.hasAttribute('ssr'));
  await page.getByRole('button', { name: 'Показать карту', exact: true }).click();
  await expect(page.locator('iframe[title="ДревМастер на карте"]')).toHaveCount(1);
});
