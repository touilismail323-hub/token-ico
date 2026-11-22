import { network } from "hardhat";

const { ethers } = await network.connect();

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");

  const INITIAL_SUPPLY = 1_000_000n;
  const TOKEN_PRICE_WEI = ethers.parseEther("0.001");

  const SimpleTokenFactory = await ethers.getContractFactory("SimpleToken");
  const token = await SimpleTokenFactory.deploy(INITIAL_SUPPLY);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("SimpleToken deployed to:", tokenAddress);

  const TokenICOFactory = await ethers.getContractFactory("TokenICO");
  const ico = await TokenICOFactory.deploy(tokenAddress, TOKEN_PRICE_WEI);
  await ico.waitForDeployment();
  const icoAddress = await ico.getAddress();
  console.log("TokenICO deployed to:", icoAddress);

  const icoAllocation = ethers.parseEther("500000");
  const transferTx = await token.transfer(icoAddress, icoAllocation);
  await transferTx.wait();
  console.log("Transferred 500,000 tokens to TokenICO");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});