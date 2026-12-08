# LeapETF — 去中心化 ETF 交易平台

> 用任意一种成分代币一键申购 / 赎回一篮子加密资产 ETF，质押 LETF 赚取 LRWD 挖矿奖励。
> 合约与前端均已部署在 **Sepolia 测试网**，可在线体验：**https://kaelo.fun/leapetf/**

---

## 一、项目简介

LeapETF 是一个运行在 Sepolia 测试网的 DeFi ETF 平台：

- **一篮子资产**：1 份 LETF（Leap ETF）由 4 种成分代币构成 —— `LBTC 0.000477 + LETH 0.015 + LINK 1.43 + USDC 10`
- **单币申购**：用任意一种成分代币（如 USDC）买入 LETF，合约自动通过 Uniswap V3 池把资金兑换成 4 种成分
- **随时赎回**：销毁 LETF，按比例换回指定的那一种代币（其余成分由合约在池子里卖出）
- **质押挖矿**：把 LETF 质押进 ETFMining，按质押占比持续获得 **LRWD** 奖励（0.01 LRWD/秒 ≈ 864 LRWD/天）
- **报价器**：ETFQuoter 实时向 Uniswap V3 Quoter 询价，找到最优兑换路径
- **测试水龙头**：TokenFaucet 每个地址每 2 小时可领一次 4 种测试代币

整套合约基于 OpenZeppelin v5.7 + Uniswap V3，前端基于 Vite + React 19 + viem + Tailwind CSS。

---

## 二、快速启动

### 1. 在线体验

直接打开 **https://kaelo.fun/leapetf/**，用 MetaMask 连接钱包并切换到 **Sepolia** 即可，无需任何安装。

### 2. 本地运行前端

```bash
cd frontend
npm install
npm run dev
# 打开 http://localhost:5173
```

> 依赖：Node.js 18+（推荐 20+）。前端使用公共 RPC `https://ethereum-sepolia-rpc.publicnode.com` 读取链上数据，交易通过你在浏览器里连接的钱包签名。

### 3. 本地构建合约 / 跑测试

```bash
# 需要 Foundry（forge/cast/anvil）
forge build
forge test                      # 单元测试（含 Sepolia fork 集成测试）
forge test --match-contract ETFQuoteSepoliaTest --fork-url $SEPOLIA_RPC_URL -vvv
forge test --match-contract ETFTradingSepoliaTest --fork-url $SEPOLIA_RPC_URL -vvv
```

### 4. 重新部署合约（可选）

`.env` 中配置 `PRIVATE_KEY`、`SEPOLIA_RPC_URL`、`ETHERSCAN_API_KEY`，然后按顺序：

```bash
forge script script/DeployBaseTokens.s.sol  --rpc-url $SEPOLIA_RPC_URL --broadcast --slow --start-fresh
forge script script/DeployETFQuoter.s.sol   --rpc-url $SEPOLIA_RPC_URL --broadcast --slow --start-fresh
# 部署 ETFTrading 前，把脚本里的 token 地址改成上面实际部署的地址
forge script script/DeployETFTrading.s.sol  --rpc-url $SEPOLIA_RPC_URL --broadcast --slow --start-fresh
forge script script/DeployETFMining.s.sol   --rpc-url $SEPOLIA_RPC_URL --broadcast --verify --slow --start-fresh
forge script script/DeployTokenFaucet.s.sol --rpc-url $SEPOLIA_RPC_URL --broadcast --slow --start-fresh
```



### 5. 部署前端到服务器（可选）

```bash
cd frontend
npm run build
ssh dzge "rm -rf /www/wwwroot/kaelo/leapetf && mkdir -p /www/wwwroot/kaelo/leapetf"
scp -r .\dist\* dzge:/www/wwwroot/kaelo/leapetf/
ssh dzge "chown -R www:www /www/wwwroot/kaelo/leapetf && chmod -R 755 /www/wwwroot/kaelo/leapetf"
```

（nginx vhost 已预留 `/leapetf/` 的 location，见 `/www/server/panel/vhost/nginx/kaelo.conf`；改配置后用 `nginx -t && nginx -s reload`。）

---

## 三、如何体验

1. **打开** https://kaelo.fun/leapetf/ ，点击右上角「连接钱包」，在 MetaMask 里切到 **Sepolia**（页面提供"一键切换"）。
2. **领测试币**：进入 **Faucet** 页，点「一键领取」拿到 LBTC / LETH / LINK / USDC（每个币种 2 小时冷却一次）。
3. **申购 ETF**：进入 **Trade** 页 → Invest → 选择代币（如 USDC）→ 输入想铸造的 LETF 数量 → 看到链上实时报价 → 点「Invest Now」→ 钱包确认授权与交易 → 获得 LETF。
4. **质押挖矿**：进入 **Stake** 页 → 输入 LETF 数量 → 「质押」，之后收益累计在「待领取」，可在 **Rewards** 页领取 LRWD。
5. **赎回**：Trade → Redeem → 选择赎回到哪种代币 → 输入 LETF 数量 → 「Redeem Now」。
6. **查看资产**：Portfolio 页可看到全部余额与质押状态；每笔交易都能在 Etherscan（交易哈希直链）核对。

> 所有代币和合约均为测试用途，没有任何真实价值。

---

## 四、项目结构

```text
leapETF/
├── src/                      # Solidity 合约
│   ├── ETFTrading.sol        # ETF 主合约（申购/赎回/费率）
│   ├── ETFQuoter.sol         # 报价器（Uniswap V3 Quoter）
│   ├── ETFMining.sol         # 质押挖矿（LETF → LRWD）
│   ├── TokenFaucet.sol       # 测试代币水龙头
│   ├── mock/MockToken.sol    # 可铸造 Mock ERC20
│   ├── interfaces/           # 接口
│   └── libraries/            # FullMath / Path 等
├── script/                   # 部署脚本（Deploy*.s.sol）
├── test/                     # Foundry 测试（含 Sepolia fork 集成测试）
├── frontend/                 # 前端（Vite + React 19 + viem + Tailwind 4）
│   └── src/pages/            # Dashboard / Trade / Stake / Rewards / Faucet / Portfolio
├── LeapETF/                  # 原始参考仓库克隆（含 proxy 教学示例）
├── proxy-pattern-notes.md    # 透明代理 / UUPS / 信标代理学习笔记
├── deployment-sepolia.json   # Sepolia 全部合约地址与交易哈希
└── foundry.toml / .env       # Foundry 配置与环境变量
```

---

## 五、Sepolia 已部署合约

| 合约                       | 地址                                         |
| -------------------------- | -------------------------------------------- |
| LBTC (MockToken, 8 位精度) | `0x68c05d239c0626A073eA9d6c5E6339c221f1f13E` |
| LETH (MockToken, 18 位)    | `0xBa11006F3A725d4e3a59cdAcbB62966d92100723` |
| LINK (MockToken, 18 位)    | `0x37c8B412a7c69AB192F8da2938741D0B37B26b88` |
| USDC (MockToken, 6 位)     | `0x776E300c1f099e02E79ef9A08f46d82b136A9d87` |
| ETFQuoter                  | `0x5d1AE70C8898C767C621eB53AbB79318C139e938` |
| ETFTrading (LETF)          | `0xeBeB4704Af0F5513E25167fe728b7a2E6c0b912C` |
| ETFMining                  | `0x23a8BaaB2993A4F742eB62BC7DFeC5E3BEf371D6` |
| LRWD（挖矿奖励）           | `0xF8Ae7b483A6535D4cA3b1dECAf96F6912689Fb94` |
| TokenFaucet                | `0xEb5AE2C66F2002D34a2D3076846bd0890200FA48` |



## 六、技术栈

| 层   | 技术                                                                                        |
| ---- | ------------------------------------------------------------------------------------------- |
| 合约 | Solidity 0.8.36、Foundry、OpenZeppelin Contracts 5.7、Uniswap V3（Quoter / SwapRouter02）   |
| 前端 | Vite 6、React 19、TypeScript、viem 2、Tailwind CSS 4                                        |
| 部署 | Foundry Script、Etherscan / Sourcify 源码验证、nginx 静态托管（https://kaelo.fun/leapetf/） |

## 七、关键机制说明

- **ETF 申赎**：`investWithToken(srcToken, to, mintAmount, maxSrcTokenAmount, swapPaths)` 先收取代币，再通过 SwapRouter 的 `exactOutput` 把 srcToken 换成各成分，最后铸造 LETF 并退还未用额度；赎回用 `exactInput` 把各成分换成目标代币。
- **滑点保护**：前端投资按报价的 105% 授权上限、赎回按报价的 97% 作为最小到手量（合约端 `minDstTokenAmount` 校验）。
- **报价器**：ETFQuoter 封装 Uniswap V3 Quoter（V1 接口），遍历 4 个费率档（0.01% / 0.05% / 0.3% / 1%），选出最优路径；`quoteExactOut`/`quoteExactIn` 均已在部署前修复布尔条件 bug。
- **挖矿**：ETFMining 采用全局指数 `miningLastIndex` 累计模式，奖励 = 质押量 × 指数增量；`reinitializer` 等升级相关说明见 `proxy-pattern-notes.md`。

## 八、常见问题

- **报价显示"暂无可用报价"**：对应代币的 Uniswap V3 池流动性不足或未初始化（本地 fork 测试时常见）。
- **交易一直 pending / 失败**：确认钱包在 Sepolia 且账户有足够 SepoliaETH 支付 gas。
- **一次交易要确认两次**：首次使用某代币时需要先 `approve` 授权，第二次才是业务交易；后续无需重复授权。
- **水龙头显示冷却中**：TokenFaucet 冷却期 2 小时/地址/币种，冷却结束后才能再次领取。
- **乱码问题**：请勿用 Windows PowerShell 的 `Get-Content`/`Set-Content` 直接编辑含中文的源文件（PS 5.1 默认 ANSI 编码会破坏 UTF-8），应使用支持 UTF-8 的编辑器。

## 九、免责声明

本项目所有合约与代币均部署于测试网，仅供学习与演示，**不具有任何真实经济价值**，请勿用于生产资金。
