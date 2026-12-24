const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("path");

test("ATROF health endpoint responds", async (t) => {
  const child = spawn(process.execPath, ["server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: "4199", NODE_ENV: "test", DATA_FILE: "test-data.json" },
    stdio: "ignore",
  });
  t.after(() => child.kill("SIGTERM"));

  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch("http://127.0.0.1:4199/api/health");
      if (response.ok) {
        const body = await response.json();
        assert.equal(body.service, "ATROF");
        return;
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.fail("Server did not start");
});

test("ATROF login rejects invalid credentials", async () => {
  const child = spawn(process.execPath, ["server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: "4200", NODE_ENV: "test" },
    stdio: "ignore",
  });
  await new Promise(resolve => setTimeout(resolve, 500));
  try {
    const response = await fetch("http://127.0.0.1:4200/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: "invalid", password: "invalid" }),
    });
    assert.equal(response.status, 401);
  } finally {
    child.kill("SIGTERM");
  }
});
