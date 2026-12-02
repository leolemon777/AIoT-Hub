import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';

interface Props {
  value: number;
  decimals?: number;
  delay?: number;
  duration?: number;
  className?: string;
}

export default function AnimatedNumber({ value, decimals = 0, delay, duration, className }: Props) {
  const v = useAnimatedNumber(value, { delay, duration });
  return (
    <span className={className}>
      {v.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  );
}
