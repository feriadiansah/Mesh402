import { app, config, PORT } from "./app.js";

app.listen(PORT, () => {
  console.log(`\n🚀 Mesh402 Stellar x402 API listening on http://localhost:${PORT}`);
  console.log(`   Network     : ${config.network}`);
  console.log(`   Asset       : ${config.paymentAsset} (${config.assetContractId})`);
  console.log(`   Facilitator : ${config.facilitatorMode}`);
  console.log(`   x402 Route  : GET /api/assets/:id/download\n`);
});
