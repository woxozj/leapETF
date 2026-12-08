# LeapETF 前端

参考 [LeapETF-UI](https://github.com/ShuraFlint/LeapETF-UI) 的视觉与布局，基于本项目在 **Sepolia 测试网**已部署的合约，实现完整可交互的前端。

## 技术栈

- Vite 6 + React 19 + TypeScript
- viem 2（钱包连接、合约读写，无需后端）
- Tailwind CSS 4

## 快速开始

```bash
cd frontend
npm install
npm run dev
# 打开 http://localhost:5173
```

也可以 `npm run build` 构建静态产物（`dist/`）。

## 页面

| 页面 | 功能 |
|---|---|
| Dashboard | ETF 实时价格、总供应量、组成、每日挖矿产出、个人持仓速览 |
| Trade | 申购（任意成分代币 → LETF）与赎回（LETF → 任意成分代币），链上实时报价 + 自动授权 + 滑点保护 |
| Stake | 质押 LETF 挖矿、解押、领取 LRWD 奖励 |
| Faucet | 领取测试代币（LBTC / LETH / LINK / USDC，2 小时冷却，支持一键领取） |
| Portfolio | 全部资产一览（LETF、质押、奖励、4 种成分代币），LETF 估值 |

## 交互说明

- 连接 MetaMask 后请在钱包中切换到 **Sepolia（11155111）**，右上角有"一键切换"。
- 所有交易：自动检测并执行 `approve` → 再调用业务合约（`investWithToken` / `redeemToToken` / `stake` 等）。
- 每笔交易等待回执后自动刷新链上数据；顶栏也有手动"刷新"按钮。
- 失败交易会显示错误原因（如余额不足、池子无流动性）。

## 合约地址（Sepolia）

| 合约 | 地址 |
|---|---|
| LETF (ETFTrading) | `0xeBeB4704Af0F5513E25167fe728b7a2E6c0b912C` |
| ETFQuoter | `0x5d1AE70C8898C767C621eB53AbB79318C139e938` |
| ETFMining | `0x23a8BaaB2993A4F742eB62BC7DFeC5E3BEf371D6` |
| TokenFaucet | `0xEb5AE2C66F2002D34a2D3076846bd0890200FA48` |
| LBTC / LETH / LINK / USDC | 见 `src/config.ts` |
| LRWD（奖励代币） | `0xF8Ae7b483A6535D4cA3b1dECAf96F6912689Fb94` |

完整部署信息见仓库根目录 `deployment-sepolia.json`。
