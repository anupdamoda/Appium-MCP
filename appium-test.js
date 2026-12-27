const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { remote } = require("webdriverio");

const url = "https://d3s9sy7ufqmcif.cloudfront.net";
const emulatorId = "emulator-5554";
const resultsDirectory = path.join(__dirname, "test-results");
const capabilities = {
  platformName: "Android",
  "appium:platformVersion": "17",
  "appium:deviceName": "sdk_gphone64_x86_64",
  "appium:udid": emulatorId,
  "appium:automationName": "UiAutomator2",
  "appium:noReset": true,
  "appium:newCommandTimeout": 120,
  browserName: "Chrome",
  "goog:chromeOptions": {
    args: ["--no-first-run", "--no-default-browser-check", "--disable-fre"],
  },
};

async function openPage(driver, route) {
  const expectedUrl = `${url}${route}`;
  await driver.url(expectedUrl);
  await driver.waitUntil(
    async () =>
      (await driver.getUrl()).endsWith(route) &&
      (await driver.getTitle()) === "Ace Online Expense Manager",
    {
      timeout: 30000,
      timeoutMsg: `The page ${expectedUrl} did not finish loading`,
    }
  );
}

async function waitForDisplayed(driver, selector, timeoutMsg) {
  const element = await driver.$(selector);
  await element.waitForDisplayed({ timeout: 30000, timeoutMsg });
  return element;
}

async function runPageTest(driver, results, name, videoName, test) {
  const startedAt = Date.now();
  const result = {
    name,
    status: "passed",
    durationMs: 0,
    video: null,
  };
  let recordingStarted = false;

  try {
    await driver.startRecordingScreen({
      timeLimit: "180",
      videoSize: "1280x720",
      bitRate: 4000000,
    });
    recordingStarted = true;
    await test();
  } catch (error) {
    result.status = "failed";
    result.error = error.stack || error.message || String(error);
  } finally {
    if (recordingStarted) {
      try {
        const recording = await driver.stopRecordingScreen();
        const video = Buffer.from(recording, "base64");
        if (video.length === 0) {
          throw new Error("Appium returned an empty screen recording");
        }
        fs.writeFileSync(path.join(resultsDirectory, videoName), video);
        result.video = videoName;
      } catch (error) {
        result.status = "failed";
        result.videoError = error.message || String(error);
        if (!result.error) {
          result.error = result.videoError;
        }
      }
    }
  }

  result.durationMs = Date.now() - startedAt;
  results.push(result);
  console.log(`${result.status.toUpperCase()}: ${name}`);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function writeReports(results, startedAt) {
  fs.mkdirSync(resultsDirectory, { recursive: true });

  const finishedAt = new Date();
  const report = {
    suite: "Appium login and registration page UI checks",
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    passed: results.filter((result) => result.status === "passed").length,
    failed: results.filter((result) => result.status === "failed").length,
    results,
  };

  fs.writeFileSync(
    path.join(resultsDirectory, "report.json"),
    `${JSON.stringify(report, null, 2)}\n`
  );

  const rows = results
    .map((result) => {
      const video = result.video
        ? `<video controls preload="metadata" width="360" src="${escapeHtml(
            result.video
          )}">Video playback is not supported.</video><br><a href="${escapeHtml(
            result.video
          )}">${escapeHtml(result.video)}</a>`
        : "";
      const error = result.error
        ? `<pre>${escapeHtml(result.error)}</pre>`
        : "";
      return `<tr><td>${escapeHtml(result.name)}</td><td class="${escapeHtml(
        result.status
      )}">${escapeHtml(result.status.toUpperCase())}</td><td>${result.durationMs} ms</td><td>${video}${error}</td></tr>`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(report.suite)}</title>
  <style>
    body { font: 16px system-ui, sans-serif; margin: 2rem auto; max-width: 1000px; padding: 0 1rem; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #ccc; padding: .65rem; text-align: left; vertical-align: top; }
    .passed { color: #16743b; font-weight: 700; }
    .failed { color: #b42318; font-weight: 700; }
    video { max-width: 100%; }
    pre { max-width: 600px; overflow: auto; white-space: pre-wrap; }
  </style>
</head>
<body>
  <h1>${escapeHtml(report.suite)}</h1>
  <p>${report.passed} passed, ${report.failed} failed; ${report.durationMs} ms</p>
  <p>Started: ${escapeHtml(report.startedAt)} | Finished: ${escapeHtml(report.finishedAt)}</p>
  <table>
    <thead><tr><th>Test</th><th>Status</th><th>Duration</th><th>Evidence</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>
`;
  fs.writeFileSync(path.join(resultsDirectory, "report.html"), html);
  return report;
}

async function main() {
  const startedAt = new Date();
  const results = [];
  let driver;
  let finalUrl;

  fs.mkdirSync(resultsDirectory, { recursive: true });

  try {
    driver = await remote({
      protocol: "http",
      hostname: "127.0.0.1",
      port: 4723,
      path: "/",
      logLevel: "info",
      capabilities,
    });

    await runPageTest(
      driver,
      results,
      "Login page displays required controls",
      "login-page.mp4",
      async () => {
        await openPage(driver, "/login");
        const email = await waitForDisplayed(
          driver,
          'input[name="email"]',
          "The login email field was not displayed"
        );
        const password = await waitForDisplayed(
          driver,
          'input[name="password"]',
          "The login password field was not displayed"
        );
        assert.equal(await email.getAttribute("type"), "email");
        assert.equal(await password.getAttribute("type"), "password");
        await waitForDisplayed(
          driver,
          '//button[normalize-space(.)="Login"]',
          "The Login button was not displayed"
        );
        await waitForDisplayed(
          driver,
          '//a[normalize-space(.)="Forgot Password?"]',
          "The Forgot Password link was not displayed"
        );
      }
    );

    await runPageTest(
      driver,
      results,
      "Registration page displays required controls and OTP notice",
      "registration-page.mp4",
      async () => {
        await openPage(driver, "/NewUserRegisterPage");
        const fullName = await waitForDisplayed(
          driver,
          'input[name="name"]',
          "The full-name field was not displayed"
        );
        const email = await waitForDisplayed(
          driver,
          'input[name="email"]',
          "The registration email field was not displayed"
        );
        const password = await waitForDisplayed(
          driver,
          'input[name="password"]',
          "The registration password field was not displayed"
        );
        assert.equal(await fullName.getAttribute("type"), "text");
        assert.equal(await email.getAttribute("type"), "email");
        assert.equal(await password.getAttribute("type"), "password");
        await waitForDisplayed(
          driver,
          '//button[normalize-space(.)="Register"]',
          "The Register button was not displayed"
        );
        const pageText = await (await driver.$("body")).getText();
        assert.match(pageText, /6 Digit OTP/i);
      }
    );

    finalUrl = await driver.getUrl();
  } catch (error) {
    results.push({
      name: "Appium session",
      status: "failed",
      durationMs: 0,
      error: error.stack || error.message || String(error),
    });
    console.error(error);
  } finally {
    if (driver) {
      try {
        await driver.deleteSession();
      } catch (error) {
        results.push({
          name: "Appium session cleanup",
          status: "failed",
          durationMs: 0,
          error: error.stack || error.message || String(error),
        });
      }
    }
  }

  if (finalUrl) {
    try {
      execFileSync(
        "adb",
        [
          "-s",
          emulatorId,
          "shell",
          "am",
          "start",
          "-a",
          "android.intent.action.VIEW",
          "-d",
          finalUrl,
          "com.android.chrome",
        ],
        { stdio: "inherit" }
      );
    } catch (error) {
      results.push({
        name: "Leave final page open in Chrome",
        status: "failed",
        durationMs: 0,
        error: error.message || String(error),
      });
    }
  }

  const report = writeReports(results, startedAt);
  console.log(
    `Report: ${path.join(resultsDirectory, "report.html")}\n` +
      `JSON: ${path.join(resultsDirectory, "report.json")}\n` +
      `Summary: ${report.passed} passed, ${report.failed} failed`
  );

  if (report.failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
