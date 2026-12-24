import type { CSSProperties } from 'react'

const CONFETTI_PIECES: Array<{
  left: string
  color: string
  size: string
  delay: string
  duration: string
  drift: string
}> = [
  { left: '6%', color: '#38bdf8', size: '10px', delay: '0s', duration: '3.6s', drift: '28px' },
  { left: '14%', color: '#fb7185', size: '8px', delay: '0.6s', duration: '4.1s', drift: '-22px' },
  { left: '23%', color: '#facc15', size: '11px', delay: '1.2s', duration: '3.8s', drift: '18px' },
  { left: '34%', color: '#34d399', size: '9px', delay: '0.3s', duration: '4.4s', drift: '-26px' },
  { left: '46%', color: '#a78bfa', size: '10px', delay: '1.5s', duration: '3.7s', drift: '30px' },
  { left: '56%', color: '#facc15', size: '8px', delay: '0.8s', duration: '4.2s', drift: '-18px' },
  { left: '65%', color: '#fb7185', size: '11px', delay: '1.9s', duration: '3.9s', drift: '24px' },
  { left: '74%', color: '#38bdf8', size: '9px', delay: '0.2s', duration: '4.5s', drift: '-28px' },
  { left: '84%', color: '#34d399', size: '10px', delay: '1.1s', duration: '3.6s', drift: '20px' },
  { left: '92%', color: '#a78bfa', size: '8px', delay: '1.7s', duration: '4.0s', drift: '-24px' },
]

export function ConfettiBurst() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[1.5rem]"
    >
      {CONFETTI_PIECES.map((piece, index) => {
        const style = {
          left: piece.left,
          width: piece.size,
          height: piece.size,
          backgroundColor: piece.color,
          animationDelay: piece.delay,
          animationDuration: piece.duration,
          '--confetti-drift': piece.drift,
        } as CSSProperties

        return <span key={index} className="confetti-piece" style={style} />
      })}
    </div>
  )
}
