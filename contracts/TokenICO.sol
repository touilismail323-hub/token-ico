// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract TokenICO {
    address public owner;
    IERC20 public token;
    uint256 public tokenPriceInWei;
    bool public saleActive = true;
    uint256 public tokensSold;

    event TokensPurchased(address indexed buyer, uint256 ethSpent, uint256 tokensReceived);
    event PriceUpdated(uint256 newPriceInWei);
    event SaleStatusChanged(bool active);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor(address _tokenAddress, uint256 _tokenPriceInWei) {
        require(_tokenAddress != address(0), "Invalid token address");
        require(_tokenPriceInWei > 0, "Price must be > 0");
        owner = msg.sender;
        token = IERC20(_tokenAddress);
        tokenPriceInWei = _tokenPriceInWei;
    }

    function buyTokens() public payable {
        require(saleActive, "ICO sale is paused");
        require(msg.value > 0, "Send ETH to buy tokens");

        uint256 tokensToBuy = (msg.value * (10 ** 18)) / tokenPriceInWei;
        require(tokensToBuy > 0, "ETH amount too small");

        uint256 availableTokens = token.balanceOf(address(this));
        require(availableTokens >= tokensToBuy, "Not enough tokens in ICO contract");

        tokensSold += tokensToBuy;
        bool sent = token.transfer(msg.sender, tokensToBuy);
        require(sent, "Token transfer failed");

        emit TokensPurchased(msg.sender, msg.value, tokensToBuy);
    }

    receive() external payable {
        buyTokens();
    }

    function setTokenPrice(uint256 _newPriceInWei) external onlyOwner {
        require(_newPriceInWei > 0, "Price must be > 0");
        tokenPriceInWei = _newPriceInWei;
        emit PriceUpdated(_newPriceInWei);
    }

    function setSaleActive(bool _active) external onlyOwner {
        saleActive = _active;
        emit SaleStatusChanged(_active);
    }

    function withdrawETH() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No ETH to withdraw");
        (bool ok, ) = payable(owner).call{value: balance}("");
        require(ok, "ETH withdrawal failed");
    }

    function withdrawUnsoldTokens() external onlyOwner {
        uint256 remaining = token.balanceOf(address(this));
        require(remaining > 0, "No tokens left");
        require(token.transfer(owner, remaining), "Token return failed");
    }
}