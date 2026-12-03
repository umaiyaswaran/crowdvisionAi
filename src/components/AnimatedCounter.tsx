import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface AnimatedCounterProps {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}

export function AnimatedCounter({
  value,
  decimals = 0,
  suffix = '',
  className = '',
}: AnimatedCounterProps) {
  const animated = useAnimatedNumber(value);
  const formatted =
    decimals > 0 ? animated.toFixed(decimals) : Math.round(animated).toLocaleString();

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}
