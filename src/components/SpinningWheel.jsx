const WHEEL_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
];

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSector(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M', cx, cy,
    'L', start.x, start.y,
    'A', r, r, 0, largeArc, 0, end.x, end.y,
    'Z',
  ].join(' ');
}

export default function SpinningWheel({ items, rotation, isSpinning, spinDurationMs = 3600 }) {
  const count = items.length;
  const cx = 200;
  const cy = 200;
  const radius = 188;

  if (count === 0) {
    return (
      <div className="wheel-wrapper">
        <div className="wheel-svg-wrap" style={{ display: 'grid', placeItems: 'center' }}>
          <span className="helper-text">無可抽籤成員</span>
        </div>
      </div>
    );
  }

  const sliceDeg = 360 / count;
  const fontSize = count <= 8 ? 14 : count <= 16 ? 11.5 : count <= 28 ? 9.5 : 8;
  const showLabels = count <= 40;

  return (
    <div className="wheel-wrapper">
      <div className="wheel-pointer" aria-hidden="true" />
      <div className="wheel-svg-wrap">
        <svg
          viewBox="0 0 400 400"
          width="100%"
          height="100%"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: isSpinning
              ? `transform ${spinDurationMs}ms cubic-bezier(0.12, 0.85, 0.16, 1)`
              : 'none',
            display: 'block',
          }}
          aria-label="幸運轉盤"
        >
          {count === 1 ? (
            <g>
              <circle cx={cx} cy={cy} r={radius} fill={WHEEL_COLORS[0]} />
              <text
                x={cx}
                y={cy - 65}
                fill="#ffffff"
                fontSize="18"
                fontWeight="800"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {items[0].name.slice(0, 12)}
              </text>
            </g>
          ) : (
            items.map((item, idx) => {
              const startAngle = idx * sliceDeg - 90;
              const endAngle = (idx + 1) * sliceDeg - 90;
              const midAngle = startAngle + sliceDeg / 2;
              const fill = WHEEL_COLORS[idx % WHEEL_COLORS.length];
              const label =
                item.name.length > 9 ? `${item.name.slice(0, 8)}…` : item.name;

              return (
                <g key={item.id}>
                  <path
                    d={describeSector(cx, cy, radius, startAngle, endAngle)}
                    fill={fill}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  {showLabels && (
                    <text
                      x={cx + radius * 0.62}
                      y={cy}
                      fill="#ffffff"
                      fontSize={fontSize}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle} ${cx} ${cy})`}
                      style={{
                        textShadow: '0 1px 2px rgba(0,0,0,0.35)',
                        userSelect: 'none',
                      }}
                    >
                      {label}
                    </text>
                  )}
                </g>
              );
            })
          )}
          <circle
            cx={cx}
            cy={cy}
            r="26"
            fill="var(--bg-surface)"
            stroke="var(--border-strong)"
            strokeWidth="4"
          />
          <circle cx={cx} cy={cy} r="9" fill="var(--primary)" />
        </svg>
      </div>
    </div>
  );
}
