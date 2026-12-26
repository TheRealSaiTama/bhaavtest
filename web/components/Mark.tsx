/** The quartered disc crash labs stick on whatever they are measuring. Here it rides the pen. */
export function MarkShape({ r }: { r: number }) {
  return (
    <>
      <circle r={r} className="mark-face" />
      <path d={`M0 0V${-r}A${r} ${r} 0 0 1 ${r} 0ZM0 0V${r}A${r} ${r} 0 0 1 ${-r} 0Z`} className="mark-ink" />
      <circle r={r} className="mark-rim" />
    </>
  );
}

export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true" className="mark">
      <MarkShape r={10} />
    </svg>
  );
}
