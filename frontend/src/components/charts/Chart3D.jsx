import { Sector } from 'recharts'

// ── Color palette ────────────────────────────────────────────────────────────
export const CHART_COLORS = [
  '#7dd3fc', '#86efac', '#fde68a', '#f9a8d4',
  '#c4b5fd', '#fdba74', '#67e8f9', '#a7f3d0',
]

// Adjust hex brightness (positive = lighten, negative = darken)
function adj(hex, delta) {
  const n   = parseInt(hex.replace('#', ''), 16)
  const clamp = v => Math.min(255, Math.max(0, v))
  const r = clamp((n >> 16)         + delta)
  const g = clamp(((n >> 8) & 0xff) + delta)
  const b = clamp((n & 0xff)        + delta)
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`
}
export const lighten = (hex, amt) => adj(hex,  amt)
export const darken  = (hex, amt) => adj(hex, -amt)

// ── Tooltip style (CSS-variable based — works with dark mode) ────────────────
export const TOOLTIP_STYLE = {
  backgroundColor : 'var(--chart-tooltip-bg)',
  border          : '1px solid var(--chart-tooltip-border)',
  color           : 'var(--chart-tooltip-color)',
  borderRadius    : '10px',
  fontSize        : '13px',
  boxShadow       : '0 8px 32px rgba(0,0,0,0.20)',
  padding         : '8px 14px',
}

// ── Pie gradient defs — render this as a direct child of <PieChart> ─────────
// IMPORTANT: must be a raw <defs> JSX element, NOT wrapped in a component,
// so Recharts passes it straight through into the SVG element.
// Call this as a tagged-template or as a plain element, e.g.:
//   {PIE_DEFS}
export const PIE_DEFS = (
  <defs>
    {CHART_COLORS.map((c, i) => (
      <radialGradient key={i} id={`pieGrad${i}`} cx="38%" cy="30%" r="68%" fx="38%" fy="30%">
        <stop offset="0%"   stopColor={lighten(c, 70)} />
        <stop offset="50%"  stopColor={c} />
        <stop offset="100%" stopColor={darken(c, 55)} />
      </radialGradient>
    ))}
  </defs>
)

// ── 3-D bar custom shape ─────────────────────────────────────────────────────
// Works for both vertical (normal) and horizontal (layout="vertical") bar charts.
// Recharts passes {x, y, width, height, fill} to custom shapes.
export function Bar3D({ x, y, width, height, fill, index = 0 }) {
  if (!height || height <= 0 || !width || width <= 0) return null

  // depth: proportional to bar width, clamped so it always looks right
  const d  = Math.max(3, Math.min(10, Math.round(width * 0.38)))
  const top   = lighten(fill, 62)   // bright top face
  const right = darken(fill, 42)    // shadowed right face

  return (
    <g>
      {/* Soft ground-shadow ellipse */}
      <ellipse
        cx={x + width / 2 + d / 2}
        cy={y + height + 4}
        rx={width / 2 + 3}
        ry={3.5}
        fill="rgba(0,0,0,0.10)"
      />

      {/* ── Back / side faces (drawn first, behind the front) ── */}

      {/* Right side face */}
      <polygon
        fill={right}
        points={`${x+width},${y} ${x+width+d},${y-d} ${x+width+d},${y+height-d} ${x+width},${y+height}`}
      />

      {/* Top face */}
      <polygon
        fill={top}
        points={`${x},${y} ${x+d},${y-d} ${x+width+d},${y-d} ${x+width},${y}`}
      />

      {/* ── Front face (main visible face) ── */}
      <rect x={x} y={y} width={width} height={height} fill={fill} rx={3} />

      {/* Gradient sheen on upper portion of front face */}
      <rect
        x={x} y={y}
        width={width}
        height={Math.min(height * 0.45, 36)}
        fill="rgba(255,255,255,0.22)"
        rx={3}
      />
    </g>
  )
}

// ── Active (hovered) pie slice — expands and glows ──────────────────────────
export function PieActiveShape(props) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={Math.max(0, innerRadius - 3)}
        outerRadius={outerRadius + 12}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.38))' }}
      />
    </g>
  )
}
