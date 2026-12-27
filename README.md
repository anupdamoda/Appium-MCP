# Appium MCP Android UI Tests

An Appium/WebDriverIO sample that automates Chrome on an Android emulator, validates the login and registration pages of Ace Online Expense Manager, and records evidence for each check.

The project also includes an MCP server configuration for running Appium tools through an MCP-compatible AI client.

## What it tests

The `npm test` command starts a session with Appium and runs two UI checks:

- **Login page** — verifies that the email and password fields, Login button, and Forgot Password link are displayed.
- **Registration page** — verifies that the name, email, and password fields, Register button, and 6 Digit OTP notice are displayed.

Each check records a screen video. The suite writes an HTML report, a JSON report, screenshots of the final page state, and videos under `test-results/`.

## Prerequisites

- Node.js 18 or newer
- npm
- Android Studio or the Android SDK command-line tools
- An Android emulator running Android 17 (API level 35)
- Appium Server 2 with the UiAutomator2 and Chromium drivers
- A Chrome browser installed in the emulator
- `adb` available on `PATH`

The following emulator settings are used by the test script:

| Setting | Value |
| --- | --- |
| Appium host | `127.0.0.1:4723` |
| Emulator AVD/UDID | `emulator-5554` |
| Android platform version | `17` |
| Device name | `sdk_gphone64_x86_64` |
| Automation | `UiAutomator2` |

The existing `emulator-5554` device and matching Android SDK device name must be running before the suite starts.

## Install

From the repository root:

```bash
npm install
```

Install Appium and its required drivers if they are not already available:

```bash
npm install --global appium
appium driver install uiautomator2
appium driver install chromium
```

Make sure `adb` and Appium are discoverable by your shell:

```bash
adb version
appium --version
```

Set `ANDROID_HOME` and the SDK platform-tools directory when they are not already configured:

```bash
# macOS/Linux example
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/tools:$ANDROID_HOME/tools/bin:$PATH"
```

On Windows, add the Android SDK and `platform-tools` directories to `ANDROID_HOME` and `PATH`.

## Start the emulator

Start an Android 17 emulator and confirm that Appium can see it:

```bash
emulator -avd <your-avd-name>
adb devices
```

The emulator must be registered as `emulator-5554`, or the `emulatorId` constant in `appium-test.js` must be changed to match a device returned by `adb devices`.

## Run the tests

Start Appium in a separate terminal:

```bash
appium --address 127.0.0.1 --port 4723
```

Then run the suite:

```bash
npm test
```

The script connects to Chrome over the Android WebView and navigates to:

- `https://d3s9sy7ufqmcif.cloudfront.net/login`
- `https://d3s9sy7ufqmcif.cloudfront.net/NewUserRegisterPage`

After the checks finish, the browser remains open on the final URL.

## Test results

The suite creates `test-results/report.html` and `test-results/report.json`. The HTML report includes pass/fail status, duration, errors, and embedded videos.

Additional artifacts include:

- `test-results/login-page.mp4`
- `test-results/registration-page.mp4`
- `test-results/login-page.png`
- `test-results/registration-page.png`

The screenshots and HTML/JSON report files currently checked into this repository are samples from a previous run.

## MCP configuration

`mcp.json` provides an example stdio MCP server entry:

```json
{
  "servers": {
    "appium-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "appium-mcp@latest"],
      "env": {
        "ANDROID_HOME": "C:\\Users\\aceau\\AppData\\Local\\Android\\Sdk"
      }
    }
  }
}
```

Add this configuration to the MCP settings of a compatible client. Update `ANDROID_HOME` to the Android SDK path on the machine running the MCP server.

The standalone Node suite in `appium-test.js` is separate from the MCP server entry. Run `npm test` for the direct WebDriverIO suite.

## Configuration

The main test settings are at the top of `appium-test.js`:

- `url` — application base URL
- `emulatorId` — Android emulator UDID
- `capabilities` — Appium and Chrome capabilities
- `resultsDirectory` — output directory for reports and media

The suite currently uses a fixed Chrome browser session and local Appium server rather than environment variables.

## Troubleshooting

**Appium cannot find the emulator**

Run `adb devices` and confirm that `emulator-5554` is online. Restart the emulator or update `emulatorId` in `appium-test.js`.

**The UiAutomator2 or Chrome session fails to start**

Check that the corresponding Appium drivers are installed:

```bash
appium driver list --installed
```

**The application page does not load**

Verify the emulator can reach the public URL and is not blocked by a proxy or TLS policy.

**Chrome is not selected**

Confirm that Chrome is installed on the emulator and that the Chromium Appium driver is available.

## Project structure

```text
appium-test.js       WebDriverIO/Appium test suite
mcp.json             Example MCP server configuration
package.json         npm scripts and dependencies
test-results/        Generated reports and media
```
