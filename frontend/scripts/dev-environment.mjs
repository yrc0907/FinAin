import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_FRONTEND_PORT = 1420;
const DEFAULT_HMR_PORT = 1421;
const DEFAULT_BACKEND_PORT = 8765;

const normalizeSlug = (value) => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return normalized || "finain";
};

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseCliArgs = (argv) => {
  const args = new Map();

  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--")) {
      continue;
    }

    args.set(key.slice(2), argv[index + 1]);
    index += 1;
  }

  return args;
};

export const isPortAvailable = (port, host = DEFAULT_HOST) =>
  new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });

export const findAvailablePort = async (startPort, excludedPorts = new Set(), host = DEFAULT_HOST) => {
  let port = startPort;

  while (excludedPorts.has(port) || !(await isPortAvailable(port, host))) {
    port += 1;
  }

  return port;
};

export const buildDevEnvironment = async ({
  repoRoot,
  frontendPath,
  preferredFrontendPort = DEFAULT_FRONTEND_PORT,
  preferredBackendPort = DEFAULT_BACKEND_PORT,
  preferredHmrPort = DEFAULT_HMR_PORT,
  host = DEFAULT_HOST,
} = {}) => {
  const takenPorts = new Set();
  const frontendPort = await findAvailablePort(preferredFrontendPort, takenPorts, host);
  takenPorts.add(frontendPort);

  const hmrPort = await findAvailablePort(preferredHmrPort, takenPorts, host);
  takenPorts.add(hmrPort);

  const backendPort = await findAvailablePort(preferredBackendPort, takenPorts, host);
  const appSlug = normalizeSlug(path.basename(repoRoot ?? frontendPath ?? "finain"));
  const frontendUrl = `http://${host}:${frontendPort}`;

  return {
    repoRoot,
    frontendPath,
    appSlug,
    host,
    frontendPort,
    hmrPort,
    backendPort,
    frontendUrl,
    backendUrl: `http://${host}:${backendPort}`,
    tauriConfig: {
      build: {
        beforeDevCommand: "pnpm dev:web",
        devUrl: frontendUrl,
      },
    },
  };
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = parseCliArgs(process.argv.slice(2));
  const payload = await buildDevEnvironment({
    repoRoot: args.get("repo-root"),
    frontendPath: args.get("frontend-path"),
    preferredFrontendPort: parsePort(args.get("frontend-port"), DEFAULT_FRONTEND_PORT),
    preferredBackendPort: parsePort(args.get("backend-port"), DEFAULT_BACKEND_PORT),
    preferredHmrPort: parsePort(args.get("hmr-port"), DEFAULT_HMR_PORT),
    host: args.get("host") || DEFAULT_HOST,
  });

  process.stdout.write(`${JSON.stringify(payload)}\n`);
}
