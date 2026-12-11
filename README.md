# HKUST 额度 · HKUST Credit

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle for HKUST students/staff who use the HKUST GenAI gateway. It adds a **Settings → HKUST 额度** section that shows:

- the current gateway **credit balance**, read server-side with your `HKUST_GENAI_API_KEY`;
- a per-model **usage dashboard**: request count, input / output / cache tokens, and an estimated cost — split into **HKUST gateway (HKD)** and **DeepSeek account (CNY)**, never summed together;
- **View usage** and **Top up** links to `https://pmt2.ust.hk/openai/`.

The API key never reaches the browser: the Host half resolves the `HKUST_GENAI_API_KEY` credential and calls `https://hkust.azure-api.net/hkust-genai/v1/balance` itself.

## Screenshot

![HKUST credit panel](docs/schematic.png)

*Schematic: the settings section and the split usage dashboard (placeholder data).*

## Install

1. Install this bundle into a DSH profile (Plugins → Add plugin pointing at this directory, or `plugin_manager install_bundle` with the local path).
2. Store your HKUST key in the DSH credential store under the name `HKUST_GENAI_API_KEY` (Models page, or `$DSH_HOME/.credentials.yaml`).
3. Open **Settings → HKUST 额度**.

Requires the `HKUST_GENAI_API_KEY` credential; nothing else is configurable.

## How it works

- `index.js` (Host) registers `GET /plugins/hkust-credit/balance` and `/plugins/hkust-credit/usage`. It resolves the credential, fetches the gateway balance, and aggregates per-model token usage from this Harness's session logs.
- `client.js` (Client) renders the Settings section, polls the balance, and shows the usage tables.

## 中文

给 HKUST GenAI 网关做的 DSH 插件：在「设置 → HKUST 额度」里显示网关余额，并提供按模型拆分的用量看板（请求数 / 输入 / 输出 / 缓存 / 估算费用，港币与人民币分开、不合并），以及查看用量、充值入口。

API key 全程在服务端使用，不会进入浏览器。

## License

MIT
