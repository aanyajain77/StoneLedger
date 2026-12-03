import { useState } from 'react';
import { Package } from 'lucide-react';

interface MaterialImageProps {
  src: string;
  alt: string;
  label: string;
  className?: string;
}

export function MaterialImage({ src, alt, label, className = '' }: MaterialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-stone-100 border border-stone-200 text-stone-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-6 h-6 mb-1.5 text-stone-400" strokeWidth={1.5} />
        <span className="text-xs font-medium text-stone-600 px-2 text-center truncate max-w-full">
          {label}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover bg-stone-100 ${className}`}
    />
  );
}
