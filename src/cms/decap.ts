import { parseArticleRequests, parseIsoDate, slugify } from '../../scripts/news-automation-utils.mjs';

interface EntryData {
  get(key: string): unknown;
  set(key: string, value: unknown): EntryData;
  delete(key: string): EntryData;
}

interface OpenEntry {
  collection: string;
  path: string | null;
  newRecord: boolean;
  hasChanged: boolean;
  data: Record<string, unknown>;
}

interface FieldActionContext {
  field: { name?: string };
  entry: OpenEntry | null;
}

interface EditorLocale {
  editor: { editorToolbar: Record<string, string> };
}

interface Decap {
  init(): void;
  getBackend(name: string): { init: (...args: unknown[]) => { getToken(): Promise<string | undefined> } };
  getLocale(name: string): EditorLocale | undefined;
  registerLocale(name: string, phrases: EditorLocale): void;
  registerCustomFormat(name: string, extension: string, formatter: {
    fromFile(content: string): { body: string };
    toFile(data: { body?: string }): string;
  }): void;
  registerEventListener(event: { name: 'preSave'; handler(args: { entry: EntryData }): EntryData }): void;
  registerFieldAction(action: {
    id: string;
    label: string;
    isAvailable(context: FieldActionContext): boolean;
    onClick(context: FieldActionContext): void;
  }): void;
}

const draftCover = '/media/news-draft-placeholder.svg';
const datedCollections = new Set(['news', 'materials', 'reviews']);
const projectCollections = new Set(['catalog', 'portfolio']);

function prepareEntry({ entry }: { entry: EntryData }) {
  const collection = String(entry.get('collection'));
  let data = entry.get('data') as EntryData;
  const title = data.get('title');

  if (entry.get('newRecord') && typeof title === 'string') {
    const slug = slugify(title, 'entry');
    if (datedCollections.has(collection)) {
      const date = String(data.get('date')).split('.').reverse().join('-');
      data = data.set(collection === 'reviews' ? 'id' : 'slug', `${date}-${slug}`);
    } else if (projectCollections.has(collection)) {
      data = data.set('slug', slug);
    }
  }

  if (collection === 'reviews') {
    return data.set('text', data.get('text') ?? '').set('images', data.get('images') ?? []).set('videos', data.get('videos') ?? []);
  }

  if (collection === 'news') {
    const status = data.get('status') ?? 'published';
    const publishAt = data.get('publishAt');
    if (status === 'scheduled') {
      try {
        parseIsoDate(publishAt, 'publishAt');
      } catch {
        throw new Error('Для запланированной статьи укажите дату автоматической публикации.');
      }
    }
    if (status === 'published' && data.get('cover') === draftCover) {
      throw new Error('Перед публикацией замените обложку черновика.');
    }
    if (!publishAt) data = data.delete('publishAt');
    return data.set('status', status).set('blocks', data.get('blocks') ?? []);
  }

  return data;
}

function registerGeneration(cms: Decap, root: HTMLElement) {
  // Decap 3.19 provides the same GitHub backend instance to the editor and these actions.
  const backend = cms.getBackend('github');
  const initBackend = backend.init;
  let editorBackend: ReturnType<typeof initBackend> | undefined;
  backend.init = (...args) => (editorBackend = initBackend(...args));

  const dialog = document.querySelector<HTMLDialogElement>('#cms-generation')!;
  const form = dialog.querySelector('form')!;
  const title = dialog.querySelector('h2')!;
  const description = dialog.querySelector<HTMLElement>('#cms-generation-description')!;
  const topicsLabel = dialog.querySelector<HTMLElement>('#cms-generation-topics-label')!;
  const topics = form.querySelector('textarea')!;
  const status = dialog.querySelector<HTMLElement>('#cms-generation-status')!;
  const runLink = dialog.querySelector('a')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const cancel = form.querySelector<HTMLButtonElement>('[data-cancel]')!;
  const repository = root.dataset.repository;
  const branch = root.dataset.branch;
  let selectedEntry: OpenEntry | null = null;
  let generatingNews = false;
  let pending = false;

  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });

  function open(entry: OpenEntry | null, news: boolean) {
    if (!entry || pending || dialog.open) return;
    selectedEntry = entry;
    generatingNews = news;
    const ready = !entry.newRecord && !entry.hasChanged && Boolean(entry.path);
    title.textContent = news ? 'Создать статьи с ИИ' : 'Сформировать описание с ИИ';
    description.textContent = ready
      ? news ? 'Статьи сохранятся в черновиках. При необходимости добавьте факты через знак |.'
        : 'ИИ обновит описание и SEO-поля, затем сохранит карточку как черновик.'
      : 'Сохраните изменения в редакторе и откройте это действие снова.';
    topicsLabel.hidden = !news || !ready;
    topics.required = news && ready;
    submit.hidden = !ready;
    runLink.hidden = true;
    status.textContent = '';
    form.reset();
    dialog.showModal();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || submit.hidden || !selectedEntry) return;
    const entry = selectedEntry;
    const workflow = generatingNews ? 'generate-news-draft.yml' : 'generate-project-copy.yml';
    pending = true;
    submit.disabled = true;
    cancel.disabled = true;
    status.textContent = 'Отправляем запрос в GitHub…';
    try {
      let payload;
      if (generatingNews) {
        const articleRequests = topics.value.trim();
        try {
          parseArticleRequests(articleRequests, Number(entry.data.maxBatchSize));
        } catch {
          throw new Error('Проверьте количество тем, повторы и длину строк. У каждой строки должна быть тема.');
        }
        payload = { inputs: { articleRequests } };
      } else {
        const { collection, path } = entry;
        if (!projectCollections.has(collection) || !path?.startsWith(`src/content/${collection}/`)) {
          throw new Error('Откройте сохранённую карточку каталога или портфолио.');
        }
        payload = { context: { type: 'entry', name: collection, path } };
      }

      const token = await editorBackend?.getToken();
      if (!token) throw new Error('Войдите в Decap CMS через GitHub и повторите запуск.');
      const response = await fetch(`https://api.github.com/repos/${repository}/actions/workflows/${workflow}/dispatches`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ref: branch, inputs: { payload: JSON.stringify(payload) } }),
      });
      if (response.status === 401) throw new Error('Сессия GitHub истекла. Выйдите из редактора и войдите снова.');
      if (!response.ok) throw new Error(`GitHub отклонил запуск (${response.status}). Проверьте права на запуск Actions.`);
      status.textContent = 'Запуск принят. Проверьте результат в GitHub Actions, затем заново откройте запись или список новостей.';
      runLink.href = `https://github.com/${repository}/actions/workflows/${workflow}`;
      runLink.hidden = false;
      submit.hidden = true;
    } catch (error) {
      status.textContent = error instanceof TypeError
        ? 'Связь с GitHub прервалась. Перед повтором проверьте список запусков в GitHub Actions.'
        : (error instanceof Error ? error.message : 'Не удалось запустить генерацию.');
    } finally {
      pending = false;
      submit.disabled = false;
      cancel.disabled = false;
    }
  });

  cms.registerFieldAction({
    id: 'generate-news',
    label: 'Создать статьи с ИИ',
    isAvailable: ({ entry, field }) => entry?.path === 'src/content/news-automation/settings.json' && field.name === 'model',
    onClick: ({ entry }) => open(entry, true),
  });
  cms.registerFieldAction({
    id: 'generate-project',
    label: 'Сформировать описание с ИИ',
    isAvailable: ({ entry, field }) => Boolean(entry && projectCollections.has(entry.collection) && field.name === 'description'),
    onClick: ({ entry }) => open(entry, false),
  });
}

export function startDecap() {
  const root = document.querySelector<HTMLElement>('#nc-root');
  if (!root) return;
  const cms = (window as Window & { CMS?: Decap }).CMS;
  if (!cms) {
    root.textContent = 'Редактор не загрузился. Обновите страницу или откройте Pages CMS.';
    return;
  }

  const russian = cms.getLocale('ru');
  if (russian) {
    cms.registerLocale('ru', {
      ...russian,
      editor: {
        ...russian.editor,
        editorToolbar: {
          ...russian.editor.editorToolbar,
          publish: 'Сохранить в GitHub',
          publishNow: 'Сохранить сейчас',
          publishAndCreateNew: 'Сохранить и создать новую запись',
          publishAndDuplicate: 'Сохранить и дублировать',
        },
      },
    });
  }

  cms.registerCustomFormat('plain-text', 'md', {
    fromFile: content => ({ body: content }),
    toFile: data => data.body ?? '',
  });
  cms.registerEventListener({ name: 'preSave', handler: prepareEntry });
  registerGeneration(cms, root);
  cms.init();
}
