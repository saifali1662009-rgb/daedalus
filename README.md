# Daedalus

Daedalus is a private browser app for generating and evaluating reusable AI skills with NVIDIA Nemotron. The browser UI is served by Vercel, a small Vercel Function protects and forwards generation requests, and a Node API service on Render calls NVIDIA.

## Local use

- Node.js 18 or newer
- An NVIDIA API key with access to `nvidia/nemotron-3.5-super-vl-120b-a12b`

Run `npm start`, then open `http://127.0.0.1:4173`. Local mode needs no external services.

## Deploy with Vercel and Render

### 1. Push the project to a private Git repository

Use a private repository. The project includes a Render Node service (`server.js`), a Vercel Function (`api/generate.js`), and static browser files (`public/`).

### 2. Create the Render web service

Create a **Web Service** from the repository with:

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Environment variable `HOST`: `0.0.0.0`
- Environment variable `DAEDALUS_PROXY_TOKEN`: a long random secret you create

Render provides `PORT`; the server reads it. `NODE_ENV=production` makes the service require the proxy token. Do not set `NVIDIA_API_KEY` on Render; each user request carries the key entered in the browser.

Copy the service's HTTPS URL, for example `https://daedalus-api.onrender.com`.

### 3. Configure Vercel

Import the same repository into Vercel. Use the **Other** framework preset and set the output directory to `public` (already declared in `vercel.json`). Add these environment variables in Vercel Project Settings:

- `RENDER_API_URL`: the Render HTTPS URL copied above
- `DAEDALUS_PROXY_TOKEN`: the same random secret set on Render

Deploy the project. The browser calls `/api/generate`; the Vercel Function forwards it to Render using the private token. The NVIDIA key is never placed in the repository or a hosting environment variable.

### 4. Restrict access to your Daedalus site

In Vercel Project Settings, open **Deployment Protection**, choose **All Deployments**, and enable **Vercel Authentication**. Give access only to your account. This protects the site and its Vercel Function. Keep the Render proxy token private; requests sent directly to Render without it are rejected.

### 5. Test

Open your protected Vercel URL, sign in, enter your NVIDIA key, and run a short skill request. Vercel and Render logs should not contain the NVIDIA key or prompt bodies; this app does not write them to disk. Remember the key is transmitted through both hosting providers to NVIDIA while a generation request is running.

## Privacy and key handling

The NVIDIA key is entered in the browser and held in page memory for the session. In a hosted deployment it travels over HTTPS through Vercel's function and the Render service to NVIDIA, then is discarded by the app after forwarding. The app does not write API keys, prompts, or outputs to disk. Hosting providers process network requests to provide their services. Generated results stay in the open page unless downloaded.

Vercel's function has a 60-second maximum configured for this project. Each specialist role is a separate request. If a Render instance is waking from idle or NVIDIA takes too long, a request may time out; retry it after the service is awake.

The selected target (Claude, ChatGPT, or portable) guides package formatting. Generation itself always uses NVIDIA Nemotron.
