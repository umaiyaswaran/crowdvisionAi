type BrandLogoProps = {
  size?: 'compact' | 'large';
};

export function BrandLogo({ size = 'compact' }: BrandLogoProps) {
  const isLarge = size === 'large';

  return (
    <span className="inline-flex shrink-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`relative block shrink-0 overflow-hidden rounded-md bg-white ${
          isLarge ? 'h-11 w-8' : 'h-10 w-7'
        }`}
      >
        <img
          src="/crowdvision-logo.png"
          alt=""
          className={`absolute left-0 top-0 max-w-none ${
            isLarge ? 'h-11' : 'h-10'
          }`}
        />
      </span>
      <span
        className={`animated-brand-title font-display font-bold tracking-tight ${
          isLarge ? 'text-lg' : 'text-base'
        }`}
      >
        CrowdVision AI
      </span>
    </span>
  );
}
