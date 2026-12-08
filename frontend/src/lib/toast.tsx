import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

export type ToastKind = 'info' | 'success' | 'error'

interface ToastItem {
  id: number
  kind: ToastKind
  text: string
}

interface ToastContextValue {
  push: (kind: ToastKind, text: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const push = useCallback((kind: ToastKind, text: string) => {
    const id = nextId++
    setItems((list) => [...list, { id, kind, text }])
    setTimeout(() => {
      setItems((list) => list.filter((t) => t.id !== id))
    }, 6000)
  }, [])

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={
              'max-w-sm rounded-lg border px-4 py-3 text-sm shadow-lg backdrop-blur ' +
              (t.kind === 'success'
                ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                : t.kind === 'error'
                  ? 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                  : 'border-sky-400/30 bg-sky-500/10 text-sky-200')
            }
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}

/** 常用：把错误对象转成可读文案 */
export function errText(err: unknown): string {
  const e = err as { shortMessage?: string; message?: string }
  return e?.shortMessage || e?.message || String(err)
}

/** 简单的 useEffect 辅助：组件挂载期间只跑一次加载 */
export function useLoad(fn: () => Promise<void> | void, deps: unknown[]) {
  useEffect(() => {
    let alive = true
    Promise.resolve(fn()).catch(console.error)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
