import assert from "node:assert/strict";
import net from "node:net";
import test from "node:test";

import { buildDevEnvironment, findAvailablePort } from "./dev-environment.mjs";

const listen = (server, port) =>
  new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

const close = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

test("findAvailablePort skips occupied ports", async () => {
  const server = net.createServer();
  await listen(server, 17650);

  try {
    const port = await findAvailablePort(17650);
    assert.notEqual(port, 17650);
  } finally {
    await close(server);
  }
});

test("buildDevEnvironment returns matching frontend url and tauri override", async () => {
  const env = await buildDevEnvironment({
    repoRoot: "C:/FinAin",
    frontendPath: "C:/FinAin/frontend",
    preferredFrontendPort: 1420,
    preferredBackendPort: 8765,
    preferredHmrPort: 1421,
  });

  assert.match(env.backendUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.match(env.frontendUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(env.tauriConfig.build.devUrl, env.frontendUrl);
  assert.notEqual(env.hmrPort, env.frontendPort);
});
