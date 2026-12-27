import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const seoSchema = z.object({
  title: z.string(),
  description: z.string(),
  canonicalPath: z.string(),
  ogImage: z.string(),
  noindex: z.boolean().optional(),
});

const orderedEntrySchema = z.object({
  order: z.number().int().nonnegative(),
});

const catalog = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/catalog' }),
  schema: orderedEntrySchema.extend({
    status: z.enum(['draft', 'published']).default('published'),
    slug: z.string().optional(),
    route: z.string().optional(),
    category: z.enum(['house', 'sauna']),
    technology: z.enum(['timber', 'frame', '']).nullish().transform((value) => value || 'timber'),
    title: z.string(),
    name: z.string(),
    area: z.string(),
    size: z.string(),
    floors: z.string(),
    rooms: z.string().optional(),
    bathrooms: z.string().optional(),
    duration: z.string(),
    material: z.string().optional(),
    features: z.array(z.string()).optional(),
    aiFacts: z.string().optional(),
    description: z.string().optional(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    image: z.string(),
    gallery: z.array(z.string()).min(1),
    floorPlans: z.array(z.string()).optional(),
  }),
});

const materialBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: z.string() }),
  z.object({ type: z.literal('heading'), text: z.string() }),
  z.object({ type: z.literal('list'), ordered: z.boolean(), items: z.array(z.string()) }),
  z.object({ type: z.literal('image'), src: z.string(), alt: z.string() }),
]);

const materials = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/materials' }),
  schema: orderedEntrySchema.extend({
    id: z.string().optional(),
    slug: z.string().optional(),
    route: z.string().optional(),
    title: z.string(),
    description: z.string(),
    date: z.string(),
    cover: z.string(),
    blocks: z.array(materialBlockSchema),
    showCover: z.boolean(),
  }),
});

const newsBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: z.string() }),
  z.object({ type: z.literal('heading'), text: z.string() }),
  z.object({ type: z.literal('quote'), text: z.string() }),
  z.object({ type: z.literal('list'), ordered: z.boolean(), items: z.array(z.string()) }),
  z.object({ type: z.literal('image'), src: z.string(), alt: z.string() }),
  z.object({ type: z.literal('video'), src: z.string() }),
]);

const news = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/news' }),
  schema: orderedEntrySchema.extend({
    status: z.enum(['draft', 'scheduled', 'published']).default('published'),
    publishAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    id: z.string().optional(),
    slug: z.string().optional(),
    route: z.string().optional(),
    title: z.string(),
    description: z.string(),
    date: z.string(),
    cover: z.string(),
    blocks: z.array(newsBlockSchema),
  }).superRefine((article, context) => {
    if (article.status === 'scheduled' && !article.publishAt) {
      context.addIssue({
        code: 'custom',
        path: ['publishAt'],
        message: 'Scheduled news must have a publication date.',
      });
    }
  }),
});

const portfolio = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/portfolio' }),
  schema: orderedEntrySchema.extend({
    status: z.enum(['draft', 'published']).default('published'),
    id: z.string().optional(),
    slug: z.string().optional(),
    route: z.string().optional(),
    title: z.string(),
    buildingType: z.string().optional(),
    location: z.string().optional(),
    area: z.string().optional(),
    material: z.string().optional(),
    completedAt: z.string().optional(),
    workScope: z.string().optional(),
    features: z.array(z.string()).optional(),
    aiFacts: z.string().optional(),
    description: z.string().optional(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    cover: z.string(),
    images: z.array(z.string()),
    floorPlans: z.array(z.string()).optional(),
  }),
});

const reviews = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/reviews' }),
  schema: orderedEntrySchema.extend({
    id: z.string().optional(),
    route: z.string().optional(),
    title: z.string(),
    description: z.string(),
    date: z.string(),
    cover: z.string(),
    text: z.string(),
    images: z.array(z.string()),
    videos: z.array(z.string()),
  }),
});

const newsAutomation = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/news-automation' }),
  schema: z.object({
    scheduleEnabled: z.boolean(),
    model: z.enum(['deepseek-flash', 'deepseek-v4-pro']),
    temperature: z.number().min(0).max(2),
    maxBatchSize: z.number().int().min(1).max(30),
    defaultCover: z.string()
      .regex(/^\/media\/[a-zA-Z0-9._/-]+$/)
      .refine((value) => !value.includes('..'), 'Media path must not contain parent directory segments.'),
  }),
});

const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const appearance = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/appearance' }),
  schema: z.object({
    accent: colorSchema,
    accentHover: colorSchema,
    accentDark: colorSchema,
    brown: colorSchema,
    ink: colorSchema,
    muted: colorSchema,
    paper: colorSchema,
    cream: colorSchema,
  }),
});

const formIdSchema = z.enum(['callback', 'catalog', 'application', 'project', 'estimate']);
const formSchema = z.object({
  id: formIdSchema,
  title: z.string(),
  description: z.string(),
  button: z.string(),
  showEmail: z.boolean().optional(),
});

const site = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/site' }),
  schema: z.object({
    navigation: z.array(z.object({ label: z.string(), href: z.string() })),
    contact: z.object({
      phoneLabel: z.string(),
      phoneHref: z.string(),
      email: z.string(),
      address: z.string(),
      company: z.string(),
    }),
    socials: z.array(z.object({
      label: z.string(),
      href: z.string(),
      kind: z.enum(['vk', 'telegram', 'whatsapp', 'max']),
    })),
    forms: z.object({
      callback: formSchema,
      catalog: formSchema,
      application: formSchema,
      project: formSchema,
      estimate: formSchema,
    }),
    contactsEyebrow: z.string(),
    mapEmbedUrl: z.string(),
    copyright: z.string(),
  }),
});

const home = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/home' }),
  schema: z.object({
    hero: z.object({
      eyebrow: z.string(),
      title: z.string(),
      background: z.string(),
      materials: z.array(z.object({ title: z.string(), image: z.string(), href: z.string() })),
    }),
    about: z.object({
      eyebrow: z.string(),
      title: z.string(),
      lead: z.string(),
      servicesTitle: z.string(),
      services: z.array(z.string()),
      detailsHref: z.string(),
      mainImage: z.string(),
      mainImageAlt: z.string(),
      secondaryImage: z.string(),
      secondaryImageAlt: z.string(),
      badgeTitle: z.string(),
      badgeText: z.string(),
      features: z.array(z.object({ title: z.string(), text: z.string() })),
    }),
    promo: z.object({
      background: z.string(),
      cards: z.array(z.object({ eyebrow: z.string(), title: z.string(), button: z.string(), href: z.string() })),
    }),
    video: z.object({ src: z.string(), title: z.string() }),
    technology: z.object({
      eyebrow: z.string(),
      title: z.string(),
      image: z.string(),
      imageAlt: z.string(),
      items: z.array(z.object({ number: z.string(), text: z.string() })),
    }),
    director: z.object({
      image: z.string(),
      imageAlt: z.string(),
      quote: z.string(),
      text: z.string(),
      name: z.string(),
      role: z.string(),
    }),
    projects: z.array(z.object({
      title: z.string(),
      image: z.string(),
      area: z.string(),
      size: z.string(),
      floors: z.string(),
      rooms: z.string(),
      target: z.string(),
    })),
    portfolio: z.array(z.object({ title: z.string(), image: z.string() })),
    reviews: z.array(z.object({
      title: z.string(),
      excerpt: z.string().optional(),
      date: z.string(),
      image: z.string(),
      href: z.string().optional(),
    })),
    news: z.array(z.object({
      title: z.string(),
      excerpt: z.string().optional(),
      date: z.string(),
      image: z.string(),
      href: z.string().optional(),
    })),
    seo: seoSchema,
  }),
});

const history = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/history' }),
  schema: z.object({
    title: z.string(),
    lead: z.array(z.string()),
    periods: z.array(z.object({
      title: z.string(),
      milestones: z.array(z.object({ year: z.string().optional(), text: z.string() })),
    })),
    gallery: z.array(z.object({ src: z.string(), alt: z.string() })),
    seo: seoSchema,
  }),
});

const packageSectionsSchema = z.array(z.object({ title: z.string(), items: z.array(z.string()) }));

const catalogSettings = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/catalog-settings' }),
  schema: z.object({
    seo: z.object({ house: seoSchema, sauna: seoSchema, frameHouse: seoSchema, frameSauna: seoSchema }),
    packageSections: packageSectionsSchema,
    framePackageSections: packageSectionsSchema.optional(),
    interiorSections: z.array(z.object({
      title: z.string(),
      description: z.string(),
      image: z.string(),
    })),
  }),
});

function seoSettingsCollection(base: string) {
  return defineCollection({
    loader: glob({ pattern: '**/*.json', base }),
    schema: seoSchema,
  });
}

const materialsSettings = seoSettingsCollection('./src/content/materials-settings');
const newsSettings = seoSettingsCollection('./src/content/news-settings');
const portfolioSettings = seoSettingsCollection('./src/content/portfolio-settings');
const reviewsSettings = seoSettingsCollection('./src/content/reviews-settings');

export const collections = {
  catalog,
  materials,
  news,
  newsAutomation,
  appearance,
  portfolio,
  reviews,
  site,
  home,
  history,
  catalogSettings,
  materialsSettings,
  newsSettings,
  portfolioSettings,
  reviewsSettings,
};
