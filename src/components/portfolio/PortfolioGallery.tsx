import { useCallback, useEffect, useState } from 'react';
import ArrowIcon from '../ui/ArrowIcon';
import GalleryLightbox from '../ui/GalleryLightbox';
import FittedImage from '../ui/FittedImage';

interface Props {
  title: string;
  images: string[];
  floorPlans?: string[];
  description?: string;
  details?: Array<{ label: string; value: string }>;
  features?: string[];
}

export default function PortfolioGallery({ title, images, floorPlans = [], description, details = [], features = [] }: Props) {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const canMove = images.length > 1;
  const move = useCallback((step: number) => {
    setActive((current) => (current + step + images.length) % images.length);
  }, [images.length]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (!canMove || expanded || /INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement).tagName)) return;
      if (event.key === 'ArrowRight') move(1);
      if (event.key === 'ArrowLeft') move(-1);
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [canMove, expanded, move]);

  return (
    <section className="portfolio-viewer" aria-labelledby="portfolio-work-title">
      <a className="portfolio-viewer__close" href="/portfolio/" aria-label="Вернуться в портфолио">×</a>
      <div className="portfolio-viewer__inner">
        <div className="portfolio-viewer__stage">
          <button className="portfolio-viewer__expand" type="button" onClick={() => setExpanded(true)} aria-label="Открыть фотографию на весь экран">
            <FittedImage src={images[active]!} alt={`${title}, фотография ${active + 1}`} width={1800} height={1200} neutral={floorPlans.includes(images[active]!)} loading="eager" />
            <span className="gallery-expand-icon" aria-hidden="true">↗</span>
          </button>
          {canMove && (
            <>
              <button className="portfolio-viewer__arrow portfolio-viewer__arrow--left" type="button" onClick={() => move(-1)} aria-label="Предыдущая фотография">
                <ArrowIcon direction="left" />
              </button>
              <button className="portfolio-viewer__arrow portfolio-viewer__arrow--right" type="button" onClick={() => move(1)} aria-label="Следующая фотография">
                <ArrowIcon />
              </button>
            </>
          )}
          <span className="portfolio-viewer__counter" aria-live="polite">{active + 1} / {images.length}</span>
        </div>

        {canMove && (
          <div className="portfolio-viewer__thumbs" aria-label="Фотографии работы">
            {images.map((image, index) => (
              <button type="button" className={index === active ? 'is-active' : ''} onClick={() => setActive(index)} aria-label={`Показать фотографию ${index + 1}`} aria-pressed={index === active} key={image}>
                <FittedImage src={image} alt="" width={180} height={120} neutral={floorPlans.includes(image)} loading={index < 5 ? 'eager' : 'lazy'} />
              </button>
            ))}
          </div>
        )}

        <h1 id="portfolio-work-title">{title}</h1>
        {(details.length > 0 || description || features.length > 0) && (
          <div className="portfolio-viewer__content">
            {details.length > 0 && (
              <dl className="portfolio-viewer__details">
                {details.map((detail) => (
                  <div key={detail.label}>
                    <dt>{detail.label}</dt>
                    <dd>{detail.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {description && (
              <div className="portfolio-viewer__description">
                {description.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean).map((paragraph, index) => (
                  <p key={`${index}-${paragraph}`}>{paragraph}</p>
                ))}
              </div>
            )}
            {features.length > 0 && (
              <ul className="portfolio-viewer__features">
                {features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
            )}
          </div>
        )}
        <a className="portfolio-viewer__back" href="/portfolio/">← Все работы</a>
        {expanded && <GalleryLightbox title={title} images={images} active={active} onChange={setActive} onClose={() => setExpanded(false)} />}
      </div>
    </section>
  );
}
