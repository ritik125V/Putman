# Putman API Helper (Chrome Extension)

Official Chrome Extension for [Putman](https://putman.r8r.in) to bypass browser CORS restrictions and access `localhost` APIs directly from Putman Web with **$0 cloud proxy load**.

---

## Features
- **Zero CORS Blocks**: Send requests to any API (`http://localhost:*`, internal intranets, and public APIs) without Same-Origin Policy errors.
- **Direct Localhost Testing**: Test your local Express, FastAPI, NestJS, or Go APIs running on `http://localhost:4000` directly from the hosted `https://putman.r8r.in` web application.
- **Custom Cookies & Forbidden Headers**: Retains full control over request headers and cookies across workflow steps.
- **Zero Vercel Server Load**: All HTTP execution happens directly inside your browser on your machine.

---

## How to Install in Chrome, Brave, or Edge (1 Minute)

1. Open **Google Chrome** (or Edge/Brave) and navigate to:
   ```
   chrome://extensions
   ```
2. In the top-right corner, turn on **"Developer mode"**.
3. In the top-left corner, click **"Load unpacked"**.
4. Select the `extension/` folder inside this repository:
   ```
   /home/ritikk/Projects/WakeUpRunner/extension
   ```
5. You will see **"Putman API Helper"** appear with status `ON`.
6. Open [Putman Web](https://putman.r8r.in) or `http://localhost:3000`. You will see the green **"Extension Active • CORS Free"** indicator!
