import { parse } from 'yaml';
import pagesYaml from '../../.pages.yml?raw';

interface PagesField {
  name: string;
  label?: string;
  type?: string;
  component?: string;
  required?: boolean;
  hidden?: boolean;
  description?: string;
  default?: unknown;
  list?: boolean | { collapsible?: { collapsed?: boolean; summary?: string } };
  fields?: PagesField[];
  blockKey?: string;
  blocks?: Array<{ name: string; label: string; fields: PagesField[] }>;
  options?: { multiple?: boolean; values?: Array<{ name: string; label: string }>; format?: string };
  pattern?: { regex: string; message: string };
}

interface PagesEntry {
  name: string;
  label: string;
  type: 'file' | 'collection';
  path: string;
  format: 'json' | 'code';
  fields?: PagesField[];
  operations: { create: boolean; delete: boolean };
  view?: { sort?: string[]; default?: { sort: string; order: 'asc' | 'desc' } };
}

const pages = parse(pagesYaml) as {
  media: { input: string; output: string };
  components: Record<string, Omit<PagesField, 'name'>>;
  content: Array<{ name: string; label: string; items: PagesEntry[] }>;
};

export const DECAP_REPOSITORY = 'metelev18/derevo18';
export const DECAP_BRANCH = 'master';

function toField(source: PagesField): Record<string, unknown> {
  const component = source.component && pages.components[source.component];
  if (source.component && !component) throw new Error(`Unknown Pages CMS component: ${source.component}`);
  const field = { ...(component || {}), ...source };
  const props: Record<string, unknown> = {
    name: field.name,
    label: field.label ?? field.name,
    required: field.required ?? false,
    hint: field.description,
    default: field.default,
  };
  if (field.hidden) return { ...props, widget: 'hidden' };

  const pattern = field.pattern && [field.pattern.regex, field.pattern.message];
  if (field.type === 'block') {
    return {
      ...props,
      widget: 'list',
      typeKey: field.blockKey ?? 'type',
      types: field.blocks?.map(block => ({
        name: block.name,
        label: block.label,
        widget: 'object',
        fields: block.fields.map(toField),
      })),
    };
  }

  let widget: Record<string, unknown>;
  switch (field.type) {
    case 'string':
    case 'text':
    case 'boolean':
      widget = { widget: field.type, pattern };
      break;
    case 'image':
      widget = { widget: 'image', choose_url: false };
      break;
    case 'number':
      widget = field.name === 'temperature'
        ? { widget: 'number', value_type: 'float', min: 0, max: 2, step: 0.1 }
        : { widget: 'number', value_type: 'int', min: field.name === 'maxBatchSize' ? 1 : 0,
          ...(field.name === 'maxBatchSize' ? { max: 30 } : {}) };
      break;
    case 'select':
      widget = { widget: 'select', options: field.options?.values?.map(value => ({ label: value.label, value: value.name })) };
      break;
    case 'date':
      widget = { widget: 'datetime', date_format: field.options?.format?.toUpperCase(), time_format: false };
      break;
    case 'object':
      widget = { widget: 'object', fields: field.fields?.map(toField) };
      break;
    default:
      throw new Error(`Unsupported Pages CMS field for Decap: ${field.name} (${field.type})`);
  }

  if (!field.list && !field.options?.multiple) return { ...props, ...widget };
  const collapse = typeof field.list === 'object' ? field.list.collapsible : undefined;
  return {
    ...props,
    widget: 'list',
    default: field.default ?? (field.required ? undefined : []),
    collapsed: collapse?.collapsed,
    summary: collapse?.summary?.replace(/\{(\w+)\}/g, '{{fields.$1}}'),
    ...(widget.fields ? { fields: widget.fields } : { field: { name: field.name, label: field.label, required: true, ...widget } }),
  };
}

const hiddenFields: Record<string, string[]> = {
  catalog: ['slug', 'route'],
  portfolio: ['id', 'slug', 'route'],
  news: ['id', 'slug', 'route'],
  materials: ['id', 'slug', 'route'],
  reviews: ['id', 'route'],
};

function folderCollection(entry: PagesEntry) {
  const sort = entry.view?.default;
  const fields = (entry.fields ?? []).map(toField);
  for (const name of hiddenFields[entry.name] ?? []) fields.push({ name, widget: 'hidden', required: false });
  if (entry.name === 'news') {
    for (const field of fields) {
      if (field.name === 'blocks') field.required = false;
    }
  }
  return {
    name: entry.name,
    label: entry.label,
    folder: entry.path,
    format: 'json',
    extension: 'json',
    create: entry.operations.create,
    delete: entry.operations.delete,
    slug: entry.name === 'reviews' ? '{{fields.id}}' : '{{fields.slug}}',
    slug_collision: 'reject',
    summary: ['catalog', 'portfolio', 'news'].includes(entry.name)
      ? '{{title}} · {{status}} · {{order}}' : '{{title}} · {{order}}',
    sortable_fields: entry.view?.sort?.map(field => sort && field === sort.sort ? { field, default_sort: sort.order } : field),
    fields,
  };
}

function fileEntry(entry: PagesEntry) {
  return {
    name: entry.name,
    label: entry.label,
    file: entry.path,
    fields: entry.format === 'code'
      ? [{ name: 'body', label: 'Текст промпта', widget: 'text', required: true }]
      : entry.fields?.map(toField),
  };
}

export function getDecapOAuthOrigin(value = import.meta.env.PUBLIC_DECAP_OAUTH_URL): string | undefined {
  if (!value?.trim()) return undefined;
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('PUBLIC_DECAP_OAUTH_URL must be an HTTPS origin without a path.');
  }
  return url.origin;
}

export function buildDecapConfig(oauthOrigin = getDecapOAuthOrigin()) {
  const collections = pages.content.flatMap(group => {
    const folders = group.items.filter(entry => entry.type === 'collection').map(folderCollection);
    const files = group.items.filter(entry => entry.type === 'file' && entry.format === 'json').map(fileEntry);
    return [...folders, ...(files.length ? [{ name: group.name, label: group.label, format: 'json', delete: false, files }] : [])];
  });
  return {
    backend: {
      name: 'github',
      repo: DECAP_REPOSITORY,
      branch: DECAP_BRANCH,
      base_url: oauthOrigin,
      auth_endpoint: 'auth',
    },
    locale: 'ru',
    publish_mode: 'simple',
    editor: { preview: false },
    media_folder: pages.media.input,
    public_folder: pages.media.output,
    show_preview_links: false,
    slug: { encoding: 'ascii', clean_accents: true },
    collections: [...collections, {
      name: 'ai_prompts',
      label: 'Промпты ИИ',
      format: 'plain-text',
      delete: false,
      files: pages.content.flatMap(group => group.items.filter(entry => entry.format === 'code').map(fileEntry)),
    }],
  };
}
