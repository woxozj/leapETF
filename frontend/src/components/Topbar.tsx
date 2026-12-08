import { useWallet } from '../lib/wallet'
import { shortAddr } from '../lib/format'
import { useToast, errText } from '../lib/toast'
import { Button } from './ui'

export function Topbar() {
  const { account, wrongNetwork, hasProvider, connect, disconnect, switchNetwork, refresh } =
    useWallet()
  const { push } = useToast()

  return (
    <header className="flex items-center justify-between border-b border-line bg-white px-6 py-4">
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted">
          {wrongNetwork ? (
            <>
              网络错误（需切换 Sepolia）
              <button
                className="ml-2 text-accent underline underline-offset-2"
                onClick={() => switchNetwork().catch((e) => push('error', errText(e)))}
              >
                切换
              </button>
            </>
          ) : account ? (
            'Sepolia'
          ) : (
            '未连接'
          )}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          className="rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-slate-100"
          onClick={refresh}
          title="刷新"
        >
          刷新
        </button>

        {account ? (
          <>
            <span className="ml-2 text-sm text-foreground">{shortAddr(account)}</span>
            <Button variant="text" className="h-9 px-3 text-sm" onClick={disconnect}>
              断开
            </Button>
          </>
        ) : (
          <Button
            className="h-9 px-4 text-sm"
            onClick={() => connect().catch((e) => push('error', errText(e)))}
          >
            {hasProvider ? '连接钱包' : '安装 MetaMask'}
          </Button>
        )}
      </div>
    </header>
  )
}
