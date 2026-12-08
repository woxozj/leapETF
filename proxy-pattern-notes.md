# 代理合约笔记：透明代理 / UUPS / 信标代理

> 基于 OpenZeppelin v5.7 源码 + 本项目 `LeapETF/proxy/` 目录（transparent / uups / beacon 三套示例）

---

## 0. 速查表（TL;DR）

| | 透明代理 | UUPS | 信标代理 |
|---|---|---|---|
| 一句话 | 升级门在**代理**，管理员专用 | 升级门在**实现**，owner 自用 | 升级门在**共享登记簿**，一改全换 |
| 部署物 | 代理 + ProxyAdmin（v5 自动建）+ 实现 | 代理 + 实现 | 代理 + Beacon + 实现 |
| 实现地址存哪 | 代理 ERC-1967 槽 | 代理 ERC-1967 槽 | 独立 Beacon 合约 |
| 升级入口 | `ProxyAdmin.upgradeAndCall` | `proxy.upgradeToAndCall` | `beacon.upgradeTo` |
| 影响面 | 单个代理 | 单个代理 | 该 beacon 下所有代理 |
| 迁移 data 钩子 | 有（upgradeToAndCall 的 data） | 有（upgradeToAndCall 的 data） | **无**（需单独调） |
| 主要风险 | 管理权集中 | 实现被恶意替换 | beacon 单点（全家沦陷） |

---

## 1. 为什么需要代理

- EVM 合约部署后**字节码不可变**，但地址已被前端、DEX、approve 授权、池子流动性等绑死；
- 代理模式把"**地址（入口）**"和"**逻辑（字节码）**"拆开：
  - 代理 = 固定地址的"门面店"，**账本（storage）永远在店里**；
  - 实现 = 可替换的"店长团队"，只负责干活；
  - 升级 = 换团队，店和账本不动。

---

## 2. 核心机制

### 2.1 delegatecall：账本跟着"调用方"走

| | `call` | `delegatecall` |
|---|---|---|
| 执行的代码 | 对方 | 对方 |
| 读写 storage | **对方**的 | **我的**（调用方） |
| `address(this)` | 对方 | 我（代理） |
| `msg.sender` | 我 | 原样保留（用户） |
| 余额 | 对方 | 我的（代理） |

> 规律：**状态落在"被调用的地址"上。** 代理转发 → 落在代理；直接调实现 → 落在实现（无用）。

### 2.2 身份分离：代理存状态、实现存逻辑

- 变量**声明**在实现合约里（决定 layout 规则），delegatecall 时**实际落在代理的 slot** 上；
- 实现合约构造函数**不能写业务状态**（会写到实现自己名下），且必须 `_disableInitializers()` 上锁；
- 初始化必须**经过代理**：构造期 `_data`、部署后经代理调 `Initialize`、或升级时带迁移 data。

### 2.3 ERC-1967 专用槽（与业务变量永不相撞）

| 内容 | 槽位 |
|---|---|
| implementation | `0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc` |
| admin | `0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103` |
| beacon | `0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50` |

验证命令：`cast storage <代理> <槽位> --rpc-url $RPC`

---

## 3. 透明代理（TransparentUpgradeableProxy）

### 3.1 原理

"透明" = **看调用人下菜碟**：

```text
非 admin 调用 → 一律 delegatecall 到实现（即使 selector 是 upgradeToAndCall）
admin 调用     → 只认 upgradeToAndCall（升级）；其他调用 revert ProxyDeniedAdminAccess
```

解决 **selector clash**：代理管理函数与业务函数同名时，两条路径严格隔离，谁也不能越界。
代价：admin 地址**不能当普通用户**（业务函数会被拒绝）。

### 3.2 本项目实现

```text
transparent/proxy.sol        → TokenFauceProxy extends TransparentUpgradeableProxy
                               constructor(_logic, _initialOwner, _data)
                               + proxyAdmin() getter + receive()
transparent/ProxyAdmin.sol   → TokenFaucetProxyAdmin extends ProxyAdmin
                               唯一升级入口 upgradeAndCall(proxy, impl, data) onlyOwner
transparent/TokenFauceV1     → Initializable + OwnableUpgradeable
                               含 Initialize(...) initializer、_disableInitializers、__gap[50]
transparent/TokenFauceV2     → V2：initialzeV2() reinitializer(2)（2h→4h）、getInitializeV2Data、__gap
```

OZ v5 关键细节：
- 构造函数内部 `new ProxyAdmin(initialOwner)`（admin = 新建 ProxyAdmin），并 `changeAdmin` 写 ADMIN_SLOT；
- admin 以 **immutable** 存于代理字节码（省 gas），**不可变**——换管理员 = 新建 ProxyAdmin / 转移其 owner；
- 代理的 `upgradeToAndCall` **不在 ABI 里**：`_fallback` 里按 selector 特判：
  `if (msg.sender == _proxyAdmin()) { if (msg.sig != upgradeToAndCall.selector) revert; else _dispatchUpgradeToAndCall(); }` else delegatecall；
- `_dispatchUpgradeToAndCall`：`abi.decode(msg.data[4:], (address, bytes))` → `ERC1967Utils.upgradeToAndCall`；
- `ProxyAdmin.upgradeAndCall` 只有 v5.0.0 一个入口（UPGRADE_INTERFACE_VERSION = "5.0.0"）。

### 3.3 升级流程 V1→V2

```text
① 部署 V2 实现（不动代理）
② 管理员（ProxyAdmin.owner）：
   ProxyAdmin.upgradeAndCall(proxy, implV2, data)
     └─ onlyOwner
     └─ proxy.upgradeToAndCall{value}(implV2, data)   ← msg.sender = ProxyAdmin
         └─ 代理 fallback：msg.sender == _admin 且 selector 匹配
            → _dispatchUpgradeToAndCall
            → ERC1967Utils.upgradeToAndCall：
                1. 校验 implV2 有代码（codelength > 0）
                2. 空 data 时 msg.value 必须为 0
                3. IMPLEMENTATION_SLOT = implV2（写代理 storage）+ emit Upgraded
                4. data 非空 → delegatecall implV2.initialzeV2()（reinitializer(2) 只跑一次）
③ 代理地址不变；用户调用自动走 V2
```

### 3.4 特点 / 坑

- ✅ 管理/用户严格隔离，心智简单；
- ✅ 代理自带升级通道，升级能力不会丢；
- ⚠️ admin 不能调业务函数；
- ⚠️ 每代理多一个 ProxyAdmin 合约；
- ⚠️ 别在代理子类加业务函数（selector 冲突风险，OZ 明确警告）。

---

## 4. UUPS（ERC1967Proxy + UUPSUpgradeable）

### 4.1 原理

**代理退化为纯转发器；升级逻辑由实现合约携带。**

```text
实现合约继承 UUPSUpgradeable → 自带 upgradeToAndCall
升级：owner 直接调 proxy.upgradeToAndCall(implV2, data)
      → 代理 fallback → delegatecall → 实现里执行（在代理上下文）
```

### 4.2 本项目实现

```text
uups/proxy.sol         → TokenFauceProxy extends ERC1967Proxy(_logic, _data)
                         无 admin、无 ProxyAdmin；+ receive()
uups/TokenFauceV1.sol  → Initializable + OwnableUpgradeable + UUPSUpgradeable
                         constructor: _disableInitializers()
                         Initialize: __Ownable_init + __UUPSUpgradeable_init
                         _authorizeUpgrade(...) override onlyOwner（v5 必须 override）
uups/TokenFauceV2.sol  → initialzeV2() reinitializer(2)、getInitializeV2Data、_authorizeUpgrade override、__gap
```

OZ v5 关键细节：
- `upgradeToAndCall(newImpl, data)`：
  - `onlyProxy`（`_checkProxy`）：`address(this) != __self` 且 `ERC1967Utils.getImplementation() == __self`——必须是"经活着的代理 delegatecall"进来，直接对实现调用会 revert `UUPSUnauthorizedCallContext`；
  - `_authorizeUpgrade(newImpl)`：权限（本项目 onlyOwner）；
  - `_upgradeToAndCallUUPS`：`try IERC1822Proxiable(newImpl).proxiableUUID() == IMPLEMENTATION_SLOT`，否则 revert——**新实现必须仍是 UUPS 兼容**（防把代理升到没有升级能力的合约而永久锁死）；
  - `ERC1967Utils.upgradeToAndCall`：写实现槽 + emit Upgraded + delegatecall data。

### 4.3 升级流程 V1→V2

```text
① 部署 V2 实现
② owner 直接调 proxy.upgradeToAndCall(implV2, getInitializeV2Data())
     └─ 代理 fallback → delegatecall → implV1.upgradeToAndCall（在代理 storage 执行）
          ├─ onlyProxy：确认在代理上下文、实现槽 == __self
          ├─ _authorizeUpgrade：onlyOwner
          ├─ proxiableUUID 校验 implV2 是 UUPS 兼容
          ├─ IMPLEMENTATION_SLOT = implV2 + emit Upgraded
          └─ delegatecall implV2.initialzeV2()（reinitializer(2)，2h→4h）
③ 之后用户调用 → delegatecall 到 V2，账本原样
```

### 4.4 特点 / 坑

- ✅ 部署最省（2 个合约）；owner 可当普通用户用；
- ✅ `proxiableUUID` 防呆，避免换错实现锁死代理；
- ⚠️ 升级能力是"实现的一部分"：实现被恶意替换 = 全权接管（owner 私钥/多签要严管）；
- ⚠️ 每次调用要执行实现里的升级入口等代码——无 admin 判断，纯转发，gas 最低；
- ⚠️ 别去掉 `UUPSUpgradeable` 继承或改坏 `upgradeToAndCall`。

---

## 5. 信标代理（BeaconProxy + UpgradeableBeacon）

### 5.1 原理

**代理不记实现地址，记的是 Beacon 合约地址；每次调用向 beacon 问"现在用哪个实现"。**

```text
用户 → 代理 fallback → _implementation() = staticcall Beacon.implementation()
     → delegatecall 该实现（读写代理 storage）
升级 → beacon.owner 调 beacon.upgradeTo(newImpl)
     → 该 beacon 下所有代理下次调用自动换新实现
```

### 5.2 本项目实现

```text
beacon/proxy.sol              → TokenFauceProxy extends BeaconProxy(beacon_, _data)
                                + implementation() getter + receive()
beacon/TokenFaucetBeacon.sol  → TokenFaucetBeacon extends UpgradeableBeacon(impl, owner)
beacon/TokenFauceV1.sol       → 同 UUPS/透明 的业务实现（Initializable + OwnableUpgradeable + __gap）
beacon/TokenFauceV2.sol       → initialzeV2() reinitializer(2)、getInitializeV2Data、__gap
```

OZ v5 关键细节：
- `BeaconProxy`：beacon 地址为 immutable，同时写 ERC-1967 `BEACON_SLOT`；构造时 `upgradeBeaconToAndCall(beacon, data)`——登记 beacon + delegatecall 实现完成初始化；
- `_implementation()` = `IBeacon(_getBeacon()).implementation()`（每次调用多一次 staticcall，gas 略高）；
- `UpgradeableBeacon.upgradeTo(newImpl)`：onlyOwner；`_setImplementation` 校验代码 + 写 `_implementation` + emit Upgraded；
- beacon 地址一旦绑定**不可变**（代理永远听这个 beacon）。

### 5.3 升级流程 V1→V2

```text
① 部署 V2 实现
② beacon.owner：beacon.upgradeTo(address(implV2))     ← 只改一根"指针"
③ 所有共享该 beacon 的代理，下次调用自动使用 V2
④ 迁移：UpgradeableBeacon.upgradeTo 没有 data 钩子！
   需单独调 proxy.initialzeV2()（经代理 delegatecall，reinitializer(2) 只跑一次）
   （或自定义 beacon 提供 upgradeToAndCall）
```

### 5.4 特点 / 坑

- ✅ 一次升级影响所有代理（工厂模式：1 beacon + N 代理）；
- ⚠️ beacon 是**共享单点**：被攻破 = 全家沦陷，owner 必须多签/时间锁；
- ⚠️ 每次调用多一次 staticcall（gas 比透明/UUPS 略高）；
- ⚠️ 升级没有迁移 data，V2 初始化逻辑要单独调；
- ⚠️ 代理无法更换 beacon（构造即绑定）。

---

## 6. 三者对比大表

| 维度 | 透明代理 | UUPS | 信标代理 |
|---|---|---|---|
| 升级逻辑位置 | 代理 `_fallback` | 实现合约 | Beacon 合约 |
| 实现地址位置 | 代理 ERC-1967 槽 | 代理 ERC-1967 槽 | 独立 Beacon |
| 部署合约数 | 3（含自动 ProxyAdmin） | 2 | 3 |
| 升级发起人 | ProxyAdmin owner | 实现 owner | beacon owner |
| 升级路径 | admin → ProxyAdmin → 代理暗门 | owner → 代理 → 实现 | owner → beacon |
| admin 能调业务吗 | ❌ 不能 | ✅ 能（owner 就是用户） | ✅ 能 |
| 升级影响面 | 1 个代理 | 1 个代理 | 该 beacon 下全部代理 |
| 每次调用开销 | immutable admin 比较 | 纯转发（最低） | 一次 staticcall 查 beacon |
| 迁移 data 钩子 | ✅ | ✅ | ❌（需单独调） |
| 防呆校验 | 无（升级通道在代理，永远可用） | ✅ proxiableUUID | ✅ 代码长度 |
| 最大风险 | 管理权集中 | 实现被恶意替换 | beacon 单点 |
| 典型场景 | 严格隔离管理/用户 | 单合约、最省部署 | 工厂批量、统一升级 |

---

## 7. 初始化与存储布局（三者通用）

- 实现：`Initializable`（`initializer` 只能执行一次）；升级迁移用 `reinitializer(n)`（版本位 n-1 → n 只一次）；
- 实现 constructor：`_disableInitializers()` 上锁，防止直接对实现初始化；
- `__gap[50]` 预留尾部槽位，未来加变量从 gap 切，保证后续布局不乱；
- **布局铁律**：V2 只能在 V1 变量末尾追加（或吃 gap），不能改顺序/类型/删减；
- 校验：`forge inspect <合约> storage-layout` 对比 V1/V2；
- 初始化三条合法路：代理构造 `_data` / 部署后经代理调 Initialize / 升级时带迁移 data（**都必须经过代理**）。

---

## 8. 常见坑合集

1. **别在代理子类加业务函数**：会绕过编译器 selector 检查，可能与 `upgradeToAndCall` 冲突，破坏透明性（OZ 注释警告）。只加查询类 view 工具。
2. **`receive()` 会吞掉 fallback**：项目 wrapper 加了空 `receive()`，纯 ETH 转账走 receive 而不是 fallback → 不触发实现逻辑。当前 faucet 无 payable 依赖所以无害。
3. **透明代理的 admin 不能当普通用户**：admin 调业务函数会 revert 且无法回退——所以 admin 用专用 ProxyAdmin 合约。
4. **UUPS 换实现必须仍是 UUPS 兼容**：不满足 `proxiableUUID` 会 revert；这是保护，别绕过。
5. **beacon 升级无 data**：V2 迁移逻辑要单独调，否则 `cooldownPeriod` 不会变成 4h。
6. **空 data + msg.value**：`upgradeToAndCall` 空 data 时 msg.value 必须为 0（OZ 检查），否则 revert。
7. **owner 权限 = 升级权**：建议多签/时间锁；透明代理尤其防止"admin 当用户用"。
8. **验证升级**：读实现槽 `cast storage <代理> 0x3608…`、查 `Upgraded` 事件、调业务函数观察行为变化。

---

## 9. 选型建议

- **透明代理**：要严格隔离"管理员"和"用户"、单合约、心智简单 → 选它；
- **UUPS**：想省部署（少一个合约）、owner 兼普通用户、单合约 → 选它（注意实现安全）；
- **信标代理**：工厂批量部署同一逻辑、要统一升级 → 选它（注意 beacon 单点风险）。

---

## 10. 部署 & 升级检查清单

### 部署
- [ ] 实现：`Initializable` + `__gap` + constructor `_disableInitializers()`
- [ ] 初始化函数 `initializer`，逻辑经代理执行
- [ ] 代理构造带 `_data`（或部署后经代理初始化）
- [ ] 透明：确认 ProxyAdmin owner；UUPS：确认实现 owner 与 `_authorizeUpgrade`；beacon：确认 beacon owner

### 升级
- [ ] 新旧实现 storage layout 兼容（`forge inspect` 对比）
- [ ] 新实现仍是 UUPS 兼容（UUPS）/ 有代码（beacon、透明）
- [ ] 迁移逻辑放 `reinitializer(n+1)`，升级时传 data（透明/UUPS）
- [ ] beacon：upgradeTo 后单独调迁移函数
- [ ] 升级后验证：实现槽、事件、业务行为

---

## 11. 本项目文件对照 & 速记

```text
LeapETF/proxy/
├─ transparent/  proxy.sol(TransparentUpgradeableProxy + proxyAdmin/receive)
│                ProxyAdmin.sol(upgradeAndCall onlyOwner) + TokenFauceV1/V2
├─ uups/         proxy.sol(ERC1967Proxy + receive) + TokenFauceV1/V2(UUPSUpgradeable)
└─ beacon/       proxy.sol(BeaconProxy + implementation/receive)
                 TokenFaucetBeacon.sol(UpgradeableBeacon) + TokenFauceV1/V2
```

三行速记：

```text
透明：升级门在代理上，管理员专用（admin 不能当用户）
UUPS：升级门在实现里，owner 自用（proxiableUUID 防锁死）
信标：升级门在共享登记簿，一改全换（beacon 是单点）
```