import { useState } from 'react';

interface BrandLogoProps {
  className?: string;
  src?: string;
  alt?: string;
}

const CANDIDATE_PATHS = ['/logo.png', '/logo.jpg', '/logo.jpeg', '/logo.webp', '/logo.svg'];

export function BrandLogo({
  className = 'w-10 h-10',
  src,
  alt = 'Logo Perusahaan',
}: BrandLogoProps) {
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [allFailed, setAllFailed] = useState(false);

  const activeSrc = src || CANDIDATE_PATHS[candidateIdx];

  const handleError = () => {
    if (!src && candidateIdx < CANDIDATE_PATHS.length - 1) {
      setCandidateIdx((prev) => prev + 1);
    } else {
      setAllFailed(true);
    }
  };

  if (allFailed || !activeSrc) {
    return (
      <div
        className={`${className} shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-500 dark:text-slate-400 select-none`}
        aria-label={alt}
        role="img"
      >
        LOGO
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      onError={handleError}
      className={`${className} shrink-0 object-contain rounded-lg`}
    />
  );
}
