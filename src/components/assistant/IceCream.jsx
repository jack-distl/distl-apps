// An ice cream cone with sprinkles, drawn in a 24 × 36 box. `bare` leaves
// the sprinkles off (for the Sprinkles switch while they're off).

const SPRINKLES = [
  [8, 7, 30, '#E8806A'], [14, 5, -20, '#7CC6E8'], [17, 10, 60, '#F5C542'],
  [6, 12, -45, '#8BD3A8'], [12, 11, 10, '#C49BE8'], [10, 4, 80, '#F2A090'],
]

export default function IceCream({ bare = false }) {
  return (
    <g>
      {/* Cone */}
      <path d="M3.5 15h17L12 35z" fill="#E8B878" stroke="#C99555" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M7 15l7 13M12 15l5.5 9M16 15l3 4M17 15L10 28M12 15l-5.5 9M8 15l-3 4" stroke="#C99555" strokeWidth="0.6" />
      {/* Scoop */}
      <path d="M2.5 15.5c-1.5-2 0-4.5 2-4.5 0-5 3.5-8 7.5-8s7.5 3 7.5 8c2 0 3.5 2.5 2 4.5-1 1.2-2.5.6-3.5 1.4-1 .8-2.5.8-3.5 0-1.2.9-3.8.9-5 0-1 .8-2.5.8-3.5 0-1-.8-2.5-.2-3.5-1.4z" fill="#FCE4EC" stroke="#F2A0B5" strokeWidth="0.8" />
      {!bare && SPRINKLES.map(([x, y, a, c], i) => (
        <rect key={i} x={x} y={y} width="3" height="1.1" rx="0.55" fill={c} transform={`rotate(${a} ${x + 1.5} ${y + 0.55})`} />
      ))}
    </g>
  )
}
