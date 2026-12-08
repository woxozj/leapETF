import { useWallet } from '../lib/wallet'
import { useToast, errText } from '../lib/toast'
import { Button } from './ui'

export function ConnectGate({ title, desc }: { title: string; desc: string }) {
  const { connect, hasProvider } = useWallet()
  const { push } = useToast()
  return (
    <main>
      <div className="py-16 px-4">
        <div className="flex min-h-[70vh] flex-col items-center justify-center">
          <div className="max-w-md rounded-lg border border-line shadow-sm">
            <div className="flex flex-col space-y-1.5 p-6 text-center">
              <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
              <p className="text-sm text-muted">{desc}</p>
            </div>
            <div className="flex flex-col items-center p-6 pt-0">
              <Button
                className="mb-2 w-full"
                onClick={() => connect().catch((e) => push('error', errText(e)))}
              >
                {hasProvider ? 'Connect with MetaMask' : '未检测到钱包，请安装 MetaMask'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

export function WrongNetworkBanner() {
  const { wrongNetwork, switchNetwork } = useWallet()
  const { push } = useToast()
  if (!wrongNetwork) return null
  return (
    <div className="mb-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
      <span>当前不在 Sepolia 测试网，请先切换网络</span>
      <Button
        variant="ghost"
        className="h-8 px-3 text-xs"
        onClick={() => switchNetwork().catch((e) => push('error', errText(e)))}
      >
        切换网络
      </Button>
    </div>
  )
}
