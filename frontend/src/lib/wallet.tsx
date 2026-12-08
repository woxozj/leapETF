import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  type Abi,
  type Address,
  type Hash,
  type WalletClient,
} from 'viem'
import { sepolia } from 'viem/chains'
import { CHAIN_ID, EXPLORER_URL, SEPOLIA_RPC_URL } from '../config'

// 只读公共客户端（用于查询余额、报价等）
export const publicClient = createPublicClient({
  chain: sepolia,
  transport: http(SEPOLIA_RPC_URL),
})

type EIP1193 = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
  on?: (event: string, cb: (...args: unknown[]) => void) => void
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void
}

function getProvider(): EIP1193 | undefined {
  const w = window as unknown as { ethereum?: EIP1193 }
  return w.ethereum
}

const CHAIN_HEX = `0x${CHAIN_ID.toString(16)}`

export interface TxRequest {
  address: Address
  abi: Abi
  functionName: string
  args?: readonly unknown[]
  value?: bigint
}

interface WalletContextValue {
  account?: Address
  chainId?: number
  wrongNetwork: boolean
  hasProvider: boolean
  connect: () => Promise<void>
  disconnect: () => void
  switchNetwork: () => Promise<void>
  /** 发送交易，等待回执后自动刷新 */
  sendTx: (req: TxRequest) => Promise<Hash>
  refreshKey: number
  refresh: () => void
}

const WalletContext = createContext<WalletContextValue | null>(null)

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Address>()
  const [chainId, setChainId] = useState<number>()
  const [refreshKey, setRefreshKey] = useState(0)
  const [hasProvider, setHasProvider] = useState(false)
  const walletRef = useRef<WalletClient | null>(null)

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  useEffect(() => {
    setHasProvider(Boolean(getProvider()))
    const eth = getProvider()
    if (!eth?.on) return
    const onAccounts = (accounts: unknown) => {
      const list = (accounts as string[]) || []
      setAccount(list.length ? (list[0] as Address) : undefined)
    }
    const onChain = (id: unknown) => setChainId(Number(id))
    eth.on('accountsChanged', onAccounts)
    eth.on('chainChanged', onChain)
    return () => {
      eth.removeListener?.('accountsChanged', onAccounts)
      eth.removeListener?.('chainChanged', onChain)
    }
  }, [])

  const connect = useCallback(async () => {
    const eth = getProvider()
    if (!eth) throw new Error('未检测到钱包，请先安装 MetaMask')
    const client = createWalletClient({ chain: sepolia, transport: custom(eth as never) })
    const accounts = await client.requestAddresses()
    if (!accounts.length) throw new Error('钱包未返回账户')
    walletRef.current = createWalletClient({
      account: accounts[0],
      chain: sepolia,
      transport: custom(eth as never),
    })
    setAccount(accounts[0])
    setChainId(await client.getChainId())
    refresh()
  }, [refresh])

  const disconnect = useCallback(() => {
    setAccount(undefined)
    walletRef.current = null
  }, [])

  const switchNetwork = useCallback(async () => {
    const eth = getProvider()
    if (!eth) throw new Error('未检测到钱包')
    try {
      await eth.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: CHAIN_HEX }],
      })
    } catch (err) {
      const e = err as { code?: number }
      if (e.code === 4902) {
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: CHAIN_HEX,
              chainName: 'Sepolia',
              nativeCurrency: { name: 'Sepolia ETH', symbol: 'ETH', decimals: 18 },
              rpcUrls: [SEPOLIA_RPC_URL],
              blockExplorerUrls: [EXPLORER_URL],
            },
          ],
        })
        await eth.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: CHAIN_HEX }],
        })
      } else {
        throw err
      }
    }
    setChainId(CHAIN_ID)
  }, [])

  const sendTx = useCallback(
    async (req: TxRequest) => {
      const client = walletRef.current
      if (!client || !account) throw new Error('请先连接钱包')
      const hash = await client.writeContract({
        address: req.address,
        abi: req.abi,
        functionName: req.functionName,
        args: req.args,
        value: req.value,
        account,
        chain: sepolia,
      } as never)
      await publicClient.waitForTransactionReceipt({ hash })
      refresh()
      return hash
    },
    [account, refresh],
  )

  const value: WalletContextValue = {
    account,
    chainId,
    wrongNetwork: chainId !== undefined && chainId !== CHAIN_ID,
    hasProvider,
    connect,
    disconnect,
    switchNetwork,
    sendTx,
    refreshKey,
    refresh,
  }

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

export function useWallet() {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider')
  return ctx
}
