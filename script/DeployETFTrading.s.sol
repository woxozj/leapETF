// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console} from "forge-std/Script.sol";
import {ETFTrading} from "../src/ETFTrading.sol";

contract DeployETFTrading is Script {
    address public constant LBTC_TOKEN =
        0x68c05d239c0626A073eA9d6c5E6339c221f1f13E;
    address public constant LETH_TOKEN =
        0xBa11006F3A725d4e3a59cdAcbB62966d92100723;
    address public constant LINK_TOKEN =
        0x37c8B412a7c69AB192F8da2938741D0B37B26b88;
    address public constant USDC_TOKEN =
        0x776E300c1f099e02E79ef9A08f46d82b136A9d87;

    address public constant UNISWAP_V3_SWAP_ROUTER =
        0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E;

    // Token amounts for 1 ETF share
    uint256 public constant LBTC_PER_SHARE = 0.000477 * 10 ** 8;
    uint256 public constant LETH_PER_SHARE = 0.015 * 10 ** 18;
    uint256 public constant LINK_PER_SHARE = 1.43 * 10 ** 18;
    uint256 public constant USDC_PER_SHARE = 10 * 10 ** 6;

    string public constant ETF_NAME = "Leap ETF";
    string public constant ETF_SYMBOL = "LETF";
    uint256 public constant MIN_MINT_AMOUNT = 1e18;

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        address[] memory tokens = new address[](4);
        tokens[0] = LBTC_TOKEN;
        tokens[1] = LETH_TOKEN;
        tokens[2] = LINK_TOKEN;
        tokens[3] = USDC_TOKEN;

        uint256[] memory initTokenAmountPerShares = new uint256[](4);
        initTokenAmountPerShares[0] = LBTC_PER_SHARE;
        initTokenAmountPerShares[1] = LETH_PER_SHARE;
        initTokenAmountPerShares[2] = LINK_PER_SHARE;
        initTokenAmountPerShares[3] = USDC_PER_SHARE;

        vm.startBroadcast(deployerPrivateKey);

        ETFTrading etfTrading = new ETFTrading(
            ETF_NAME,
            ETF_SYMBOL,
            tokens,
            initTokenAmountPerShares,
            MIN_MINT_AMOUNT,
            UNISWAP_V3_SWAP_ROUTER
        );

        vm.stopBroadcast();

        console.log("ETFTrading deployed at:", address(etfTrading));
    }
}
