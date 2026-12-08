// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console} from "forge-std/Script.sol";
import {TokenFaucet} from "../src/TokenFaucet.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract DeployTokenFaucet is Script {
    function run() external {
        vm.startBroadcast();

        // 1. 获取四种 MockToken
        IERC20 wbtc = IERC20(0x68c05d239c0626A073eA9d6c5E6339c221f1f13E);

        IERC20 weth = IERC20(0xBa11006F3A725d4e3a59cdAcbB62966d92100723);

        IERC20 link = IERC20(0x37c8B412a7c69AB192F8da2938741D0B37B26b88);

        IERC20 usdc = IERC20(0x776E300c1f099e02E79ef9A08f46d82b136A9d87);

        // 2. 部署 TokenFaucet
        TokenFaucet faucet = new TokenFaucet(
            address(wbtc),
            address(weth),
            address(link),
            address(usdc)
        );

        // 3. 从部署者钱包向水龙头充值
        require(wbtc.transfer(address(faucet), 10 * 1e8));
        require(weth.transfer(address(faucet), 50 * 1e18));
        require(link.transfer(address(faucet), 5000 * 1e18));
        require(usdc.transfer(address(faucet), 50000 * 1e6));

        vm.stopBroadcast();

        // 4. 输出部署信息
        console.log("TokenFaucet deployed at:", address(faucet));
        console.log("WBTC balance:", wbtc.balanceOf(address(faucet)));
        console.log("WETH balance:", weth.balanceOf(address(faucet)));
        console.log("LINK balance:", link.balanceOf(address(faucet)));
        console.log("USDC balance:", usdc.balanceOf(address(faucet)));
    }
}
