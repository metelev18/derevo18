import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import catalogSettings from '../content/catalog-settings/index.json' with { type: 'json' };
import {
  allProjects,
  basePackageSections,
  catalogSections,
  catalogSeo,
  getCatalogProjectsForEnvironment,
  getCatalogSectionProjects,
  getProjectCatalogSection,
  getProjectDescription,
  getProjectPackageSections,
  getProjectSeo,
  getRelatedProjects,
  houseProjects,
  interiorSections,
  saunaProjects,
} from './catalog';

function isSafeLocalMediaPath(path: string) {
  return /^\/media\/[a-zA-Z0-9._/-]+$/.test(path) && !path.includes('..');
}

function mediaFileExists(path: string) {
  return existsSync(resolve(process.cwd(), 'public', path.replace(/^\/+/, '')));
}

describe('catalog content', () => {
  it('contains projects from both catalogs and keeps the combined list complete', () => {
    expect(houseProjects.length).toBeGreaterThan(0);
    expect(saunaProjects.length).toBeGreaterThan(0);
    expect(allProjects).toHaveLength(houseProjects.length + saunaProjects.length);
    expect(allProjects.every((project) => project.category === 'house' || project.category === 'sauna')).toBe(true);
    expect(allProjects.every((project) => project.status === 'draft' || project.status === 'published')).toBe(true);

    const productionProjects = getCatalogProjectsForEnvironment(allProjects, 'production');
    expect(productionProjects.every((project) => project.status === 'published')).toBe(true);
    expect(productionProjects).toHaveLength(
      allProjects.filter((project) => project.status === 'published').length,
    );
  });

  it('uses unique local routes and local images', () => {
    const mediaPaths = allProjects.flatMap((project) => [project.image, ...project.gallery, ...(project.floorPlans ?? [])]);

    expect(new Set(allProjects.map((project) => project.route)).size).toBe(allProjects.length);
    expect(allProjects.every((project) => project.route.startsWith('/') && project.route.endsWith('/'))).toBe(true);
    expect(allProjects.every((project) => project.gallery.length > 0)).toBe(true);
    expect(mediaPaths.every(isSafeLocalMediaPath)).toBe(true);
    expect(mediaPaths.every(mediaFileExists)).toBe(true);
    expect(JSON.stringify(allProjects)).not.toContain('tildacdn.com');
  });

  it('defines local metadata for all four catalog sections and keeps related projects in the same section', () => {
    for (const [key, seo] of Object.entries(catalogSeo)) {
      expect(seo.canonicalPath).toBe(catalogSections[key as keyof typeof catalogSections].href);
    }
    const firstHouse = houseProjects[0]!;
    const itsSection = getProjectCatalogSection(firstHouse);
    const related = getCatalogSectionProjects(itsSection).filter((project) => project.route !== firstHouse.route).slice(0, 3);
    expect(getRelatedProjects(firstHouse, 3)).toEqual(related);

    const generatedProject = {
      ...houseProjects[0]!,
      status: 'published' as const,
      description: 'Уникальное описание проекта.',
      seoTitle: 'Индивидуальный SEO-заголовок',
      seoDescription: 'Индивидуальное SEO-описание.',
    };
    expect(getProjectDescription(generatedProject)).toBe(generatedProject.description);
    expect(getProjectSeo(generatedProject)).toMatchObject({
      title: generatedProject.seoTitle,
      description: generatedProject.seoDescription,
    });
    const draftProject = { ...generatedProject, status: 'draft' as const };
    expect(getCatalogProjectsForEnvironment([generatedProject, draftProject], 'production'))
      .toEqual([generatedProject]);
    expect(getCatalogProjectsForEnvironment([generatedProject, draftProject], 'preview'))
      .toHaveLength(2);
    expect(getProjectSeo(draftProject).noindex).toBe(true);
  });

  it('places frame projects in separate lists and selects only the frame package', () => {
    const house = { ...houseProjects[0]!, technology: 'timber' as const };
    const sauna = { ...saunaProjects[0]!, technology: 'timber' as const };
    const frameHouse = { ...house, technology: 'frame' as const, description: undefined };
    const frameSauna = { ...sauna, technology: 'frame' as const };
    const projects = [house, sauna, frameHouse, frameSauna];

    expect(getCatalogSectionProjects('house', projects)).toEqual([house]);
    expect(getCatalogSectionProjects('sauna', projects)).toEqual([sauna]);
    expect(getCatalogSectionProjects('frameHouse', projects)).toEqual([frameHouse]);
    expect(getCatalogSectionProjects('frameSauna', projects)).toEqual([frameSauna]);
    expect(getProjectPackageSections(house)).toEqual(basePackageSections);
    expect(getProjectPackageSections(frameHouse)).toEqual(catalogSettings.framePackageSections ?? []);
    expect(getProjectPackageSections(frameSauna)).toEqual(catalogSettings.framePackageSections ?? []);
    expect(getProjectDescription(frameHouse)).toContain('каркасной технологии');
  });

  it('defines the complete package and house interior sections', () => {
    expect(basePackageSections).toHaveLength(6);
    expect(interiorSections).toHaveLength(5);
    expect(interiorSections.every((section) => section.image.startsWith('/media/catalog-interior-'))).toBe(true);
  });
});
