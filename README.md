# HKUST credit

Shows the credit balance of the HKUST GenAI gateway (`https://hkust.azure-api.net/hkust-genai/v1/balance`) inside Settings, next to the account balance, with **View usage** and **Top up** links to `https://pmt2.ust.hk/openai/`.

The Host half reads the `HKUST_GENAI_API_KEY` credential from the DSH credential store and calls the balance endpoint server-side, so the key never reaches the browser. The client half renders a Settings section that polls the balance through the same-origin route `/plugins/hkust-credit/balance` every 60 seconds and on demand.

## Configuration

Both halves use fixed constants:

- balance endpoint: `https://hkust.azure-api.net/hkust-genai/v1/balance`
- credential ref: `HKUST_GENAI_API_KEY`
- portal (usage and top-up): `https://pmt2.ust.hk/openai/`

Edit `index.js` and `client.js` to change them, then reinstall the bundle.
