import type { ReactNode } from 'react'

export function Button({
  children,
  onClick,
  disabled,
  loading,
  variant = 'primary',
  className = '',
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  loading?: boolean
  variant?: 'primary' | 'ghost' | 'text'
  className?: string
  type?: 'button' | 'submit'
}) {
  const styles =
    variant === 'primary'
      ? 'bg-blue-500 text-white hover:bg-blue-600'
      : variant === 'text'
        ? 'text-red-500 hover:bg-red-50'
        : 'border border-line bg-white text-foreground hover:bg-slate-50'
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={
        'inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ' +
        styles +
        ' ' +
        className
      }
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  )
}

export function Spinner() {
  return (
    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
  )
}

export function StatusBar({
  kind,
  text,
  hash,
}: {
  kind: 'idle' | 'info' | 'success' | 'error'
  text: string
  hash?: string
}) {
  if (kind === 'idle' || !text) return null
  const color =
    kind === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : kind === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : 'border-sky-200 bg-sky-50 text-sky-700'
  return (
    <div className={'mt-4 flex items-center rounded-lg border px-4 py-2.5 text-sm ' + color}>
      {kind === 'info' ? <Spinner /> : null}
      <span className={kind === 'info' ? 'ml-2' : ''}>{text}</span>
      {hash ? (
        <a
          className="ml-2 underline underline-offset-2"
          href={`https://sepolia.etherscan.io/tx/${hash}`}
          target="_blank"
          rel="noreferrer"
        >
          查看交易
        </a>
      ) : null}
    </div>
  )
}
