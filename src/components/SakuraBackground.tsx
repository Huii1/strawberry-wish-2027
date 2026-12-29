const PETALS = [
  { left: '6%', delay: '0s', duration: '11s', size: 13 },
  { left: '19%', delay: '2.4s', duration: '13s', size: 10 },
  { left: '34%', delay: '4.8s', duration: '10s', size: 14 },
  { left: '52%', delay: '1.2s', duration: '14s', size: 11 },
  { left: '68%', delay: '3.6s', duration: '12s', size: 13 },
  { left: '84%', delay: '5.5s', duration: '11.5s', size: 12 },
  { left: '93%', delay: '2.0s', duration: '13.5s', size: 9 },
];

export function SakuraBackground({ disabled }: { disabled?: boolean }) {
  if (disabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {PETALS.map((p, idx) => (
        <svg
          key={idx}
          className="sakura-petal"
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.duration,
            width: p.size,
            height: p.size,
          }}
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M12 2 C16 6, 21 11, 18 17 C16 20, 13 21, 12 18 C11 21, 8 20, 6 17 C3 11, 8 6, 12 2 Z"
            fill={idx % 2 === 0 ? '#FFB3CE' : '#FFD1E3'}
            opacity="0.72"
          />
        </svg>
      ))}
    </div>
  );
}
