import os from "node:os";
import path from "node:path";

// Each test file runs in its own worker, with its own store.
process.env.DEMO_STORE_PATH = path.join(os.tmpdir(), `filtr-test-${process.pid}-${process.env.VITEST_POOL_ID ?? "0"}.json`);
