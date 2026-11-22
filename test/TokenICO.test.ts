import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();

describe("SimpleToken & TokenICO", function () {
  const INITIAL_SUPPLY = 1_000_000n;
  const TOKEN_PRICE_WEI = ethers.parseEther("0.001");

  async function deployFixture() {
    const [owner, buyer] = await ethers.getSigners();

    const SimpleTokenFactory = await ethers.getContractFactory("SimpleToken");
    const token = await SimpleTokenFactory.deploy(INITIAL_SUPPLY);
    await token.waitForDeployment();

    const TokenICOFactory = await ethers.getContractFactory("TokenICO");
    const ico = await TokenICOFactory.deploy(
      await token.getAddress(),
      TOKEN_PRICE_WEI
    );
    await ico.waitForDeployment();

    const icoAllocation = ethers.parseEther("500000");
    await token.transfer(await ico.getAddress(), icoAllocation);

    return { token, ico, owner, buyer, icoAllocation };
  }

  it("Should deploy SimpleToken with initial supply assigned to owner", async function () {
    const { token, ico, owner, icoAllocation } = await deployFixture();

    const expectedTotal = ethers.parseEther(INITIAL_SUPPLY.toString());
    expect(await token.totalSupply()).to.equal(expectedTotal);
    expect(await token.balanceOf(await ico.getAddress())).to.equal(icoAllocation);
    expect(await token.balanceOf(owner.address)).to.equal(
      expectedTotal - icoAllocation
    );
  });

  it("Should allow users to buy tokens by sending ETH", async function () {
    const { token, ico, buyer } = await deployFixture();

    const ethToSpend = ethers.parseEther("0.1");
    const expectedTokens = ethers.parseEther("100");

    await expect(
      ico.connect(buyer).buyTokens({ value: ethToSpend })
    )
      .to.emit(ico, "TokensPurchased")
      .withArgs(buyer.address, ethToSpend, expectedTokens);

    expect(await token.balanceOf(buyer.address)).to.equal(expectedTokens);
    expect(await ico.tokensSold()).to.equal(expectedTokens);
  });

  it("Should allow owner to update token price and pause/resume sale", async function () {
    const { ico, owner, buyer } = await deployFixture();

    const newPrice = ethers.parseEther("0.002");
    await expect(ico.connect(owner).setTokenPrice(newPrice))
      .to.emit(ico, "PriceUpdated")
      .withArgs(newPrice);

    expect(await ico.tokenPriceInWei()).to.equal(newPrice);

    await expect(ico.connect(owner).setSaleActive(false))
      .to.emit(ico, "SaleStatusChanged")
      .withArgs(false);

    await expect(
      ico.connect(buyer).buyTokens({ value: ethers.parseEther("0.01") })
    ).to.be.revertedWith("ICO sale is paused");
  });

  it("Should allow owner to withdraw collected ETH", async function () {
    const { ico, owner, buyer } = await deployFixture();

    const ethSpent = ethers.parseEther("0.2");
    await ico.connect(buyer).buyTokens({ value: ethSpent });

    const icoAddress = await ico.getAddress();
    expect(await ethers.provider.getBalance(icoAddress)).to.equal(ethSpent);

    const ownerBalanceBefore = await ethers.provider.getBalance(owner.address);

    const tx = await ico.connect(owner).withdrawETH();
    await tx.wait();

    expect(await ethers.provider.getBalance(icoAddress)).to.equal(0n);
    const ownerBalanceAfter = await ethers.provider.getBalance(owner.address);
    expect(ownerBalanceAfter).to.be.greaterThan(ownerBalanceBefore);
  });
});