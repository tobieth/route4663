// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/Route4663.sol";

interface Vm {
    function prank(address msgSender) external;
    function startPrank(address msgSender) external;
    function stopPrank() external;
    function expectRevert(bytes calldata revertData) external;
    function expectRevert(bytes4 selector) external;
    function warp(uint256 newTimestamp) external;
}

contract MockERC20 is IERC20Minimal {
    string public name;
    string public symbol;
    uint8 public decimals;

    mapping(address => uint256) public override balanceOf;
    mapping(address => mapping(address => uint256)) public override allowance;

    constructor(string memory _name, string memory _symbol, uint8 _decimals) {
        name = _name;
        symbol = _symbol;
        decimals = _decimals;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external override returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external override returns (bool) {
        require(balanceOf[msg.sender] >= amount, "bal");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
        require(balanceOf[from] >= amount, "bal");
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "allow");
        allowance[from][msg.sender] = allowed - amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract MockSwapRouter02 is ISwapRouter02 {
    uint256 public rateNum = 100;
    uint256 public rateDen = 100;

    function setRate(uint256 num, uint256 den) external {
        rateNum = num;
        rateDen = den;
    }

    function exactInputSingle(ExactInputSingleParams calldata params)
        external
        payable
        override
        returns (uint256 amountOut)
    {
        IERC20Minimal(params.tokenIn).transferFrom(msg.sender, address(this), params.amountIn);
        // Bonus output on 500 fee tier so tests distinguish pools
        uint256 bonus = params.fee == 500 ? 1 : 0;
        amountOut = (params.amountIn * (rateNum + bonus)) / rateDen;
        require(amountOut >= params.amountOutMinimum, "slip");
        MockERC20(params.tokenOut).mint(params.recipient, amountOut);
    }

    function exactInput(ExactInputParams calldata params)
        external
        payable
        override
        returns (uint256 amountOut)
    {
        address tokenIn;
        address tokenOut;
        bytes memory p = params.path;
        assembly {
            tokenIn := shr(96, mload(add(p, 32)))
            tokenOut := shr(96, mload(add(add(p, 32), sub(mload(p), 20))))
        }
        IERC20Minimal(tokenIn).transferFrom(msg.sender, address(this), params.amountIn);
        amountOut = (params.amountIn * rateNum) / rateDen;
        require(amountOut >= params.amountOutMinimum, "slip");
        MockERC20(tokenOut).mint(params.recipient, amountOut);
    }

    function exactOutputSingle(ExactOutputSingleParams calldata params)
        external
        payable
        override
        returns (uint256 amountIn)
    {
        amountIn = (params.amountOut * rateDen) / rateNum;
        require(amountIn <= params.amountInMaximum, "maxIn");
        IERC20Minimal(params.tokenIn).transferFrom(msg.sender, address(this), amountIn);
        MockERC20(params.tokenOut).mint(params.recipient, params.amountOut);
    }
}

contract MockAggregator {
    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut) external {
        IERC20Minimal(tokenIn).transferFrom(msg.sender, address(this), amountIn);
        MockERC20(tokenOut).mint(msg.sender, amountOut);
    }
}

contract Route4663Test {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    Route4663 router;
    MockSwapRouter02 uni;
    MockAggregator agg;
    MockERC20 usdg;
    MockERC20 nvda;

    address owner = address(0xA11CE);
    address treasury = address(0xBEEF);
    address trader = address(0xCAFE);

    function setUp() public {
        usdg = new MockERC20("Global Dollar", "USDG", 6);
        nvda = new MockERC20("NVIDIA Token", "NVDA", 18);
        uni = new MockSwapRouter02();
        agg = new MockAggregator();
        router = new Route4663(address(uni), owner, treasury, 10); // 10 bps = 0.10%

        usdg.mint(trader, 10_000e6);
        vm.prank(trader);
        usdg.approve(address(router), type(uint256).max);
    }

    function test_swapExactInputSingle_collectsFeeAndZeroCustody() public {
        vm.prank(trader);
        uint256 out = router.swapExactInputSingle(
            address(usdg),
            address(nvda),
            500,
            1_000e6,
            900e6,
            block.timestamp + 60,
            bytes32("UNI_V3_500")
        );

        // 10 bps of 1,000 = 1 USDG fee
        assert(usdg.balanceOf(treasury) == 1e6);
        assert(router.totalFeesByToken(address(usdg)) == 1e6);
        assert(router.totalSwaps() == 1);
        // Zero resting custody & zero leftover allowance
        assert(usdg.balanceOf(address(router)) == 0);
        assert(nvda.balanceOf(address(router)) == 0);
        assert(usdg.allowance(address(router), address(uni)) == 0);
        // Bonus 1% on fee tier 500 mock
        assert(out == (999e6 * 101) / 100);
        assert(nvda.balanceOf(trader) == out);
    }

    function test_swapExactInputPath_multihop() public {
        address weth = address(0xE740);
        bytes memory path = abi.encodePacked(address(usdg), uint24(500), weth, uint24(3000), address(nvda));

        vm.prank(trader);
        uint256 out = router.swapExactInputPath(
            address(usdg),
            address(nvda),
            path,
            500e6,
            490e6,
            block.timestamp + 60,
            bytes32("UNI_V3_2HOP")
        );

        assert(usdg.balanceOf(treasury) == 500_000); // 0.5 USDG (10 bps)
        assert(out == 499_500_000);
        assert(router.totalSwaps() == 1);
    }

    function test_swapExactOutputSingle_refundsUnused() public {
        uint256 beforeUsdg = usdg.balanceOf(trader);

        vm.prank(trader);
        uint256 spent = router.swapExactOutputSingle(
            address(usdg),
            address(nvda),
            500,
            400e6,
            500e6,
            block.timestamp + 60,
            bytes32("EXACT_OUT")
        );

        assert(nvda.balanceOf(trader) == 400e6);
        assert(spent == 400e6 + 400_000); // 400 + 0.10% fee
        assert(usdg.balanceOf(trader) == beforeUsdg - spent);
        assert(usdg.balanceOf(address(router)) == 0);
    }

    function test_swapSplitExactInput_atomicMultiLeg() public {
        Route4663.SplitLeg[] memory legs = new Route4663.SplitLeg[](2);
        legs[0] = Route4663.SplitLeg({fee: 500, path: "", amountIn: 600e6});
        legs[1] = Route4663.SplitLeg({fee: 3000, path: "", amountIn: 400e6});

        vm.prank(trader);
        uint256 out = router.swapSplitExactInput(
            address(usdg),
            address(nvda),
            legs,
            1_000e6,
            990e6,
            block.timestamp + 60,
            bytes32("SPLIT_60_40")
        );

        assert(out > 999e6);
        assert(usdg.balanceOf(treasury) == 1e6);
        assert(usdg.balanceOf(address(router)) == 0);
    }

    function test_executeAllowlistedCall_blocksUnlistedAndWorksWhenAllowed() public {
        bytes memory data = abi.encodeWithSelector(
            MockAggregator.swap.selector,
            address(usdg),
            address(nvda),
            999e6,
            1_005e6
        );

        vm.prank(trader);
        vm.expectRevert(abi.encodeWithSelector(Route4663.TargetNotAllowlisted.selector, address(agg)));
        router.executeAllowlistedCall(
            address(agg),
            address(usdg),
            address(nvda),
            1_000e6,
            1_000e6,
            block.timestamp + 60,
            data,
            bytes32("ZEROEX")
        );

        vm.prank(owner);
        router.setTargetAllowlisted(address(agg), true);

        vm.prank(trader);
        uint256 received = router.executeAllowlistedCall(
            address(agg),
            address(usdg),
            address(nvda),
            1_000e6,
            1_000e6,
            block.timestamp + 60,
            data,
            bytes32("ZEROEX")
        );

        assert(received == 1_005e6);
        assert(usdg.allowance(address(router), address(agg)) == 0);
    }

    function test_setFeeBps_enforcesHardCap() public {
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(Route4663.FeeTooHigh.selector, uint16(16), uint16(15)));
        router.setFeeBps(16);

        vm.prank(owner);
        router.setFeeBps(15);
        assert(router.feeBps() == 15);
    }

    function test_deadlineExpiredReverts() public {
        vm.warp(1000);
        vm.prank(trader);
        vm.expectRevert(Route4663.DeadlineExpired.selector);
        router.swapExactInputSingle(
            address(usdg),
            address(nvda),
            500,
            100e6,
            1,
            999,
            bytes32("EXP")
        );
    }

    function test_pauseStopsSwaps() public {
        vm.prank(owner);
        router.setPaused(true);

        vm.prank(trader);
        vm.expectRevert(Route4663.Paused.selector);
        router.swapExactInputSingle(
            address(usdg),
            address(nvda),
            500,
            100e6,
            1,
            block.timestamp + 60,
            bytes32("PAUSED")
        );
    }

    function testFuzz_feeNeverExceedsMax(uint16 requested) public {
        if (requested > 15) {
            vm.prank(owner);
            vm.expectRevert(abi.encodeWithSelector(Route4663.FeeTooHigh.selector, requested, uint16(15)));
            router.setFeeBps(requested);
        } else {
            vm.prank(owner);
            router.setFeeBps(requested);
            assert(router.feeBps() == requested);
        }
    }
}
