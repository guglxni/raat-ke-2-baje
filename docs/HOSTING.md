# Putting the game online

The game runs on Azure App Service, which gives it `https` (browsers need it for the microphone) and WebSockets.

## Update it

```bash
az login          # once
npm run deploy    # sends the last commit of this folder
```

## Set it up from nothing

```bash
az group create -n rg-raat-ke-2-baje -l southindia
az appservice plan create -g rg-raat-ke-2-baje -n asp-raat-ke-2-baje --is-linux --sku F1
az webapp create -g rg-raat-ke-2-baje -p asp-raat-ke-2-baje -n raat-ke-2-baje --runtime "NODE:24-lts" --https-only true
az webapp config set -g rg-raat-ke-2-baje -n raat-ke-2-baje --web-sockets-enabled true --startup-file "node tools/serve.mjs"
az webapp config appsettings set -g rg-raat-ke-2-baje -n raat-ke-2-baje --settings \
  HOST=0.0.0.0 BEHIND_PROXY=1 LISTEN_MINUTES_A_DAY=200 SCM_DO_BUILD_DURING_DEPLOYMENT=false
npm run deploy
```

Without a key, players tap their excuses. To let them speak, add `SARVAM_API_KEY` under Settings, Environment variables in the Azure portal. Never put it in a file or a chat.

F1 is free, with 60 minutes of processor time a day and 5 live connections at once. When a day's allowance runs out, Azure shows an error page until midnight UTC. For a crowd, move to B1, which is paid, and back again afterwards:

```bash
az appservice plan update -g rg-raat-ke-2-baje -n asp-raat-ke-2-baje --sku B1
```

## What limits the Sarvam bill

- `LISTEN_MINUTES_A_DAY` covers all players together. When it is used up, players tap instead, until midnight UTC. The count is kept in memory, so a restart sets it back to zero.
- One address can make 150 requests a minute, and one answer can be 25 seconds.
- Other websites are turned away. A program can pretend to be our page, so the daily limit is the one that counts.
