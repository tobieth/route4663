// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Minimal {
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @notice Canonical Uniswap V3 SwapRouter02 interface (no deadline field in structs)
interface ISwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    struct ExactInputParams {
        bytes path;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
    }

    struct ExactOutputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountOut;
        uint256 amountInMaximum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params)
        external
        payable
        returns (uint256 amountOut);

    function exactInput(ExactInputParams calldata params)
        external
        payable
        returns (uint256 amountOut);

    function exactOutputSingle(ExactOutputSingleParams calldata params)
        external
        payable
        returns (uint256 amountIn);
}

/// @title Route4663 — Non-Custodial Best-Fill Execution Router for Robinhood Chain (Chain ID 4663)
/// @notice Thin, zero-resting-custody router with hard-capped fees (MAX_FEE_BPS = 15),
///         allowlisted aggregator/RFQ targets, exact-output stock-share swaps, and atomic splits.
contract Route4663 {
    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/
    error Unauthorized();
    error ZeroAddress();
    error ZeroAmount();
    error DeadlineExpired();
    error Paused();
    error FeeTooHigh(uint16 requested, uint16 maxAllowed);
    error InsufficientOutput(uint256 received, uint256 minimum);
    error ExcessInput(uint256 required, uint256 maxAllowed);
    error TargetNotAllowlisted(address target);
    error InvalidSplit();
    error Reentrancy();
    error TransferFailed();
    error ApproveFailed();
    error ExternalCallFailed(bytes reason);

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/
    event SwapExecuted(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 feeAmount,
        bytes32 routeTag
    );
    event FeeBpsUpdated(uint16 oldFeeBps, uint16 newFeeBps);
    event FeeRecipientUpdated(address oldRecipient, address newRecipient);
    event TargetAllowlistUpdated(address indexed target, bool allowed);
    event PausedUpdated(bool paused);
    event OwnershipTransferStarted(address indexed currentOwner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event RescueExecuted(address indexed token, address indexed to, uint256 amount);

    /*//////////////////////////////////////////////////////////////
                            CONSTANTS & STATE
    //////////////////////////////////////////////////////////////*/
    uint16 public constant BPS_DENOMINATOR = 10_000;
    /// @notice Hard immutable ceiling: 0.15% (15 bps) maximum router fee
    uint16 public constant MAX_FEE_BPS = 15;

    ISwapRouter02 public immutable swapRouter02;

    address public owner;
    address public pendingOwner;
    address public feeRecipient;
    uint16 public feeBps;
    bool public paused;

    mapping(address => bool) public allowlistedTargets;

    /// @notice On-chain transparency telemetry (consumed by /fees proof ledger)
    uint256 public totalSwaps;
    mapping(address => uint256) public totalFeesByToken;
    mapping(address => uint256) public totalVolumeInByToken;

    uint256 private _locked = 1;

    /*//////////////////////////////////////////////////////////////
                                 TYPES
    //////////////////////////////////////////////////////////////*/
    struct SplitLeg {
        /// @notice If path.length == 0, routes exactInputSingle using `fee`. Otherwise uses `exactInput(path)`.
        uint24 fee;
        bytes path;
        uint256 amountIn;
    }

    /*//////////////////////////////////////////////////////////////
                               MODIFIERS
    //////////////////////////////////////////////////////////////*/
    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier nonReentrant() {
        if (_locked != 1) revert Reentrancy();
        _locked = 2;
        _;
        _locked = 1;
    }

    modifier notPaused() {
        if (paused) revert Paused();
        _;
    }

    modifier checkDeadline(uint256 deadline) {
        if (block.timestamp > deadline) revert DeadlineExpired();
        _;
    }

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/
    constructor(
        address _swapRouter02,
        address _owner,
        address _feeRecipient,
        uint16 _feeBps
    ) {
        if (_swapRouter02 == address(0) || _owner == address(0) || _feeRecipient == address(0)) {
            revert ZeroAddress();
        }
        if (_feeBps > MAX_FEE_BPS) revert FeeTooHigh(_feeBps, MAX_FEE_BPS);

        swapRouter02 = ISwapRouter02(_swapRouter02);
        owner = _owner;
        feeRecipient = _feeRecipient;
        feeBps = _feeBps;

        emit OwnershipTransferred(address(0), _owner);
        emit FeeRecipientUpdated(address(0), _feeRecipient);
        emit FeeBpsUpdated(0, _feeBps);
    }

    /*//////////////////////////////////////////////////////////////
                         DIRECT & MULTIHOP SWAPS
    //////////////////////////////////////////////////////////////*/

    /// @notice Direct single-pool exact-input swap through Uniswap V3 SwapRouter02
    function swapExactInputSingle(
        address tokenIn,
        address tokenOut,
        uint24 fee,
        uint256 amountIn,
        uint256 amountOutMinimum,
        uint256 deadline,
        bytes32 routeTag
    )
        external
        nonReentrant
        notPaused
        checkDeadline(deadline)
        returns (uint256 amountOut)
    {
        if (tokenIn == address(0) || tokenOut == address(0)) revert ZeroAddress();
        if (amountIn == 0) revert ZeroAmount();

        _safeTransferFrom(tokenIn, msg.sender, address(this), amountIn);

        uint256 feeAmount = _collectFee(tokenIn, amountIn);
        uint256 swapAmount = amountIn - feeAmount;

        _forceApprove(tokenIn, address(swapRouter02), swapAmount);

        uint256 balBefore = IERC20Minimal(tokenOut).balanceOf(msg.sender);
        amountOut = swapRouter02.exactInputSingle(
            ISwapRouter02.ExactInputSingleParams({
                tokenIn: tokenIn,
                tokenOut: tokenOut,
                fee: fee,
                recipient: msg.sender,
                amountIn: swapAmount,
                amountOutMinimum: amountOutMinimum,
                sqrtPriceLimitX96: 0
            })
        );
        uint256 received = IERC20Minimal(tokenOut).balanceOf(msg.sender) - balBefore;
        _forceApprove(tokenIn, address(swapRouter02), 0);

        if (received < amountOutMinimum) revert InsufficientOutput(received, amountOutMinimum);

        _recordTelemetry(tokenIn, amountIn, feeAmount);
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, amountIn, received, feeAmount, routeTag);
        return received;
    }

    /// @notice Multi-hop exact-input swap (e.g. USDG -> WETH -> NVDA) via Uniswap V3 SwapRouter02
    function swapExactInputPath(
        address tokenIn,
        address tokenOut,
        bytes calldata path,
        uint256 amountIn,
        uint256 amountOutMinimum,
        uint256 deadline,
        bytes32 routeTag
    )
        external
        nonReentrant
        notPaused
        checkDeadline(deadline)
        returns (uint256 amountOut)
    {
        if (tokenIn == address(0) || tokenOut == address(0)) revert ZeroAddress();
        if (amountIn == 0 || path.length < 43) revert ZeroAmount();

        _safeTransferFrom(tokenIn, msg.sender, address(this), amountIn);

        uint256 feeAmount = _collectFee(tokenIn, amountIn);
        uint256 swapAmount = amountIn - feeAmount;

        _forceApprove(tokenIn, address(swapRouter02), swapAmount);

        uint256 balBefore = IERC20Minimal(tokenOut).balanceOf(msg.sender);
        amountOut = swapRouter02.exactInput(
            ISwapRouter02.ExactInputParams({
                path: path,
                recipient: msg.sender,
                amountIn: swapAmount,
                amountOutMinimum: amountOutMinimum
            })
        );
        uint256 received = IERC20Minimal(tokenOut).balanceOf(msg.sender) - balBefore;
        _forceApprove(tokenIn, address(swapRouter02), 0);

        if (received < amountOutMinimum) revert InsufficientOutput(received, amountOutMinimum);

        _recordTelemetry(tokenIn, amountIn, feeAmount);
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, amountIn, received, feeAmount, routeTag);
        return received;
    }

    /// @notice Exact-output single-pool swap (for ERC-8056 "Exact Shares" buys)
    /// @dev Refunds 100% of unused `tokenIn` back to `msg.sender` in the same transaction.
    function swapExactOutputSingle(
        address tokenIn,
        address tokenOut,
        uint24 fee,
        uint256 amountOut,
        uint256 amountInMaximum,
        uint256 deadline,
        bytes32 routeTag
    )
        external
        nonReentrant
        notPaused
        checkDeadline(deadline)
        returns (uint256 totalSpent)
    {
        if (tokenIn == address(0) || tokenOut == address(0)) revert ZeroAddress();
        if (amountOut == 0 || amountInMaximum == 0) revert ZeroAmount();

        _safeTransferFrom(tokenIn, msg.sender, address(this), amountInMaximum);

        // Reserve worst-case fee budget inside amountInMaximum so user never pays above cap
        uint256 maxFeeBudget = (amountInMaximum * feeBps) / BPS_DENOMINATOR;
        uint256 maxSwapBudget = amountInMaximum - maxFeeBudget;

        _forceApprove(tokenIn, address(swapRouter02), maxSwapBudget);

        uint256 balBefore = IERC20Minimal(tokenOut).balanceOf(msg.sender);
        uint256 amountInUsed = swapRouter02.exactOutputSingle(
            ISwapRouter02.ExactOutputSingleParams({
                tokenIn: tokenIn,
                tokenOut: tokenOut,
                fee: fee,
                recipient: msg.sender,
                amountOut: amountOut,
                amountInMaximum: maxSwapBudget,
                sqrtPriceLimitX96: 0
            })
        );
        uint256 received = IERC20Minimal(tokenOut).balanceOf(msg.sender) - balBefore;
        _forceApprove(tokenIn, address(swapRouter02), 0);

        if (received < amountOut) revert InsufficientOutput(received, amountOut);

        uint256 feeAmount = _collectFee(tokenIn, amountInUsed);
        totalSpent = amountInUsed + feeAmount;
        if (totalSpent > amountInMaximum) revert ExcessInput(totalSpent, amountInMaximum);

        uint256 refund = amountInMaximum - totalSpent;
        if (refund > 0) {
            _safeTransfer(tokenIn, msg.sender, refund);
        }

        _recordTelemetry(tokenIn, totalSpent, feeAmount);
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, totalSpent, received, feeAmount, routeTag);
        return totalSpent;
    }

    /// @notice Atomic split-order execution across multiple Uniswap V3 pools/paths
    function swapSplitExactInput(
        address tokenIn,
        address tokenOut,
        SplitLeg[] calldata legs,
        uint256 amountInTotal,
        uint256 amountOutMinimum,
        uint256 deadline,
        bytes32 routeTag
    )
        external
        nonReentrant
        notPaused
        checkDeadline(deadline)
        returns (uint256 totalReceived)
    {
        if (tokenIn == address(0) || tokenOut == address(0)) revert ZeroAddress();
        if (amountInTotal == 0) revert ZeroAmount();
        if (legs.length < 2 || legs.length > 5) revert InvalidSplit();

        uint256 legSum;
        for (uint256 i = 0; i < legs.length; i++) {
            if (legs[i].amountIn == 0) revert InvalidSplit();
            legSum += legs[i].amountIn;
        }
        if (legSum != amountInTotal) revert InvalidSplit();

        _safeTransferFrom(tokenIn, msg.sender, address(this), amountInTotal);

        uint256 feeAmount = _collectFee(tokenIn, amountInTotal);
        uint256 swapBudget = amountInTotal - feeAmount;

        _forceApprove(tokenIn, address(swapRouter02), swapBudget);

        uint256 balBefore = IERC20Minimal(tokenOut).balanceOf(msg.sender);
        uint256 allocated;

        for (uint256 i = 0; i < legs.length; i++) {
            // Distribute fee proportionally; last leg gets exact remaining dust
            uint256 legSwapAmount = (i == legs.length - 1)
                ? (swapBudget - allocated)
                : (legs[i].amountIn * swapBudget) / amountInTotal;
            allocated += legSwapAmount;

            if (legs[i].path.length == 0) {
                swapRouter02.exactInputSingle(
                    ISwapRouter02.ExactInputSingleParams({
                        tokenIn: tokenIn,
                        tokenOut: tokenOut,
                        fee: legs[i].fee,
                        recipient: msg.sender,
                        amountIn: legSwapAmount,
                        amountOutMinimum: 0,
                        sqrtPriceLimitX96: 0
                    })
                );
            } else {
                swapRouter02.exactInput(
                    ISwapRouter02.ExactInputParams({
                        path: legs[i].path,
                        recipient: msg.sender,
                        amountIn: legSwapAmount,
                        amountOutMinimum: 0
                    })
                );
            }
        }

        _forceApprove(tokenIn, address(swapRouter02), 0);

        totalReceived = IERC20Minimal(tokenOut).balanceOf(msg.sender) - balBefore;
        if (totalReceived < amountOutMinimum) {
            revert InsufficientOutput(totalReceived, amountOutMinimum);
        }

        _recordTelemetry(tokenIn, amountInTotal, feeAmount);
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, amountInTotal, totalReceived, feeAmount, routeTag);
        return totalReceived;
    }

    /*//////////////////////////////////////////////////////////////
                  ALLOWLISTED RFQ / AGGREGATOR CALLS
    //////////////////////////////////////////////////////////////*/

    /// @notice Execute a swap via an owner-allowlisted RFQ/aggregator (e.g. 0x AllowanceHolder / Rialto)
    /// @dev Enforces pre/post balance delta >= amountOutMinimum and resets approval to zero afterwards.
    function executeAllowlistedCall(
        address target,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOutMinimum,
        uint256 deadline,
        bytes calldata callData,
        bytes32 routeTag
    )
        external
        nonReentrant
        notPaused
        checkDeadline(deadline)
        returns (uint256 received)
    {
        if (!allowlistedTargets[target]) revert TargetNotAllowlisted(target);
        if (tokenIn == address(0) || tokenOut == address(0)) revert ZeroAddress();
        if (amountIn == 0) revert ZeroAmount();

        _safeTransferFrom(tokenIn, msg.sender, address(this), amountIn);

        uint256 feeAmount = _collectFee(tokenIn, amountIn);
        uint256 swapAmount = amountIn - feeAmount;

        _forceApprove(tokenIn, target, swapAmount);

        uint256 outBefore = IERC20Minimal(tokenOut).balanceOf(address(this));
        (bool ok, bytes memory reason) = target.call(callData);
        _forceApprove(tokenIn, target, 0);
        if (!ok) revert ExternalCallFailed(reason);

        uint256 outAfter = IERC20Minimal(tokenOut).balanceOf(address(this));
        received = outAfter - outBefore;
        if (received < amountOutMinimum) revert InsufficientOutput(received, amountOutMinimum);

        _safeTransfer(tokenOut, msg.sender, received);

        // Return any unspent tokenIn back to user
        uint256 leftoverIn = IERC20Minimal(tokenIn).balanceOf(address(this));
        if (leftoverIn > 0) {
            _safeTransfer(tokenIn, msg.sender, leftoverIn);
        }

        _recordTelemetry(tokenIn, amountIn, feeAmount);
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, amountIn, received, feeAmount, routeTag);
        return received;
    }

    /*//////////////////////////////////////////////////////////////
                           ADMIN & GOVERNANCE
    //////////////////////////////////////////////////////////////*/

    function setFeeBps(uint16 newFeeBps) external onlyOwner {
        if (newFeeBps > MAX_FEE_BPS) revert FeeTooHigh(newFeeBps, MAX_FEE_BPS);
        emit FeeBpsUpdated(feeBps, newFeeBps);
        feeBps = newFeeBps;
    }

    function setFeeRecipient(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert ZeroAddress();
        emit FeeRecipientUpdated(feeRecipient, newRecipient);
        feeRecipient = newRecipient;
    }

    function setTargetAllowlisted(address target, bool allowed) external onlyOwner {
        if (target == address(0)) revert ZeroAddress();
        allowlistedTargets[target] = allowed;
        emit TargetAllowlistUpdated(target, allowed);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit PausedUpdated(_paused);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert Unauthorized();
        emit OwnershipTransferred(owner, pendingOwner);
        owner = pendingOwner;
        pendingOwner = address(0);
    }

    /// @notice Recover ERC-20 tokens mistakenly sent directly to this contract
    function rescueToken(address token, address to, uint256 amount) external onlyOwner {
        if (token == address(0) || to == address(0)) revert ZeroAddress();
        _safeTransfer(token, to, amount);
        emit RescueExecuted(token, to, amount);
    }

    /*//////////////////////////////////////////////////////////////
                               INTERNALS
    //////////////////////////////////////////////////////////////*/

    function _collectFee(address tokenIn, uint256 amountIn) internal returns (uint256 feeAmount) {
        if (feeBps == 0) return 0;
        feeAmount = (amountIn * feeBps) / BPS_DENOMINATOR;
        if (feeAmount > 0) {
            _safeTransfer(tokenIn, feeRecipient, feeAmount);
            totalFeesByToken[tokenIn] += feeAmount;
        }
    }

    function _recordTelemetry(address tokenIn, uint256 amountIn, uint256 /* feeAmount */) internal {
        totalSwaps += 1;
        totalVolumeInByToken[tokenIn] += amountIn;
    }

    function _safeTransfer(address token, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, amount)
        );
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, amount)
        );
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }

    function _forceApprove(address token, address spender, uint256 amount) internal {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.approve.selector, spender, amount)
        );
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) {
            // Reset to 0 first for strict ERC-20s like USDT
            (bool ok0, bytes memory data0) = token.call(
                abi.encodeWithSelector(IERC20Minimal.approve.selector, spender, 0)
            );
            if (!ok0 || (data0.length != 0 && !abi.decode(data0, (bool)))) revert ApproveFailed();
            if (amount > 0) {
                (bool ok2, bytes memory data2) = token.call(
                    abi.encodeWithSelector(IERC20Minimal.approve.selector, spender, amount)
                );
                if (!ok2 || (data2.length != 0 && !abi.decode(data2, (bool)))) revert ApproveFailed();
            }
        }
    }
}
