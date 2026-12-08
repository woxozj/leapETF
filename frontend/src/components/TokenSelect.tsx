import { useEffect, useRef, useState } from 'react'
import { TOKENS, type TokenKey, tokenInfo } from '../config'
import { IMG } from '../assets'
import { fmt } from '../lib/format'

export function TokenSelect({
  value,
  onChange,
  balances,
  decimalsMap,
  disabled,
}: {
  value: TokenKey
  onChange: (k: TokenKey) => void
  balances: Partial<Record<TokenKey, bigint>>
  decimalsMap: Record<TokenKey, number>
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const info = tokenInfo(value)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-lg border border-line px-4 py-3 text-left transition hover:bg-slate-50 disabled:opacity-50"
      >
        <img src={IMG[info.key]} alt={info.symbol} width={20} height={20} />
        <span className="font-medium text-blue-600">{info.symbol}</span>
        <span className="text-xs text-muted">{info.name}</span>
        <span className="ml-auto text-xs text-muted">
          {fmt(balances[value], decimalsMap[value])}
        </span>
        <Chevron open={open} />
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-lg border border-line bg-white shadow-lg">
          {TOKENS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={
                'flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ' +
                (t.key === value ? 'text-blue-600' : 'text-slate-700')
              }
              onClick={() => {
                onChange(t.key)
                setOpen(false)
              }}
            >
              <img src={IMG[t.key]} alt={t.symbol} width={20} height={20} />
              <span className="font-medium">{t.symbol}</span>
              <span className="text-xs text-muted">{t.name}</span>
              <span className="ml-auto text-xs text-muted">
                {fmt(balances[t.key], decimalsMap[t.key])}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={'ml-1 h-4 w-4 text-muted transition-transform ' + (open ? 'rotate-180' : '')}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m6 9 6 6 6-6" />
    </svg>
  )
}
