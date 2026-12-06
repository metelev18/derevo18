interface Props {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  neutral?: boolean;
  className?: string;
}

export default function FittedImage({ src, alt, width, height, loading = 'lazy', neutral = false, className = '' }: Props) {
  return (
    <span className={`fitted-image${neutral ? ' fitted-image--neutral' : ''}${className ? ` ${className}` : ''}`}>
      <img className="fitted-image__foreground" src={src} alt={alt} width={width} height={height} loading={loading} decoding="async" />
      {!neutral && (
        <img className="fitted-image__backdrop" src={src} alt="" aria-hidden="true" width={width} height={height} loading={loading} decoding="async" />
      )}
    </span>
  );
}
