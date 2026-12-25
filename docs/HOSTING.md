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
  HOST=0.0.0.0 BEHIND_PROXY=1 LISTEN_MINUTES_A_DAY=200 SCM_DO_BUILD_DURING_DEPLOYMENT=false \
  TURNS_A_DAY=2 TURNS_SIGNED_IN=6 TURNS_PER_ADDRESS=40 STATE_FILE=/home/today.json \
  JUDGE_PASS="$(openssl rand -hex 12)"
npm run deploy
```

Without a key, players tap their excuses. To let them speak, add `SARVAM_API_KEY` under Settings, Environment variables in the Azure portal. Never put it in a file or a chat.

F1 is free, with 60 minutes of processor time a day and 5 live connections at once. When a day's allowance runs out, Azure shows an error page until midnight UTC. For a crowd, move to B1, which is paid, and back again afterwards:

```bash
az appservice plan update -g rg-raat-ke-2-baje -n asp-raat-ke-2-baje --sku B1
```

## The link for judges

Open `https://raat-ke-2-baje.azurewebsites.net/?pass=` with the value of `JUDGE_PASS` at the end. The browser remembers it for 30 days. Judges then need no turns and no account. Read the value in the Azure portal, share it only with them, and change it to end it.

## Signing in by email

Signing in is optional and only gives more speaking turns. [Better Auth](https://better-auth.com) (MIT) makes and checks the codes, and Azure Communication Services sends them. There is no database: the session is an encrypted cookie.

It is off until it is set up. Each mail costs a small amount (Azure listed $0.00025 in September 2026), and an address that Azure provides can send only 10 mails an hour. A domain of your own raises that to 100.

```bash
G=rg-raat-ke-2-baje; APP=raat-ke-2-baje
az extension add -n communication
az provider register -n Microsoft.Communication --wait
az communication email create -g $G -n raat-mail --location global --data-location India
az communication email domain create -g $G --email-service-name raat-mail -n AzureManagedDomain \
  --location global --domain-management AzureManaged
DOMAIN=$(az communication email domain show -g $G --email-service-name raat-mail -n AzureManagedDomain --query id -o tsv)
az communication create -g $G -n raat-talk --location global --data-location India --linked-domains "$DOMAIN"
TALK=$(az communication show -g $G -n raat-talk --query id -o tsv)
ME=$(az webapp identity assign -g $G -n $APP --query principalId -o tsv)
az role assignment create --assignee-object-id "$ME" --assignee-principal-type ServicePrincipal \
  --role "Communication and Email Service Owner" --scope "$TALK"
az webapp config appsettings set -g $G -n $APP --output none --settings \
  BETTER_AUTH_SECRET="$(openssl rand -base64 32)" BETTER_AUTH_URL=https://$APP.azurewebsites.net \
  EMAIL_ENDPOINT="https://$(az communication show --ids "$TALK" --query hostName -o tsv)" \
  EMAIL_FROM="DoNotReply@$(az communication email domain show --ids "$DOMAIN" --query mailFromSenderDomain -o tsv)"
```

These commands have not been run yet. Codes by text message are not included: Azure's list of countries for text messages does not have India, and Indian operators ask senders to register first.

## What limits the Sarvam bill

- `LISTEN_MINUTES_A_DAY` covers all players together. When it is used up, players tap instead, until midnight UTC. `STATE_FILE` keeps the count through a restart. On App Service, `/home` is the folder that lasts.
- A player gets `TURNS_A_DAY` speaking turns, or `TURNS_SIGNED_IN` after signing in. A turn is 15 minutes with up to 6 minutes of sound, which is a few games. Without a turn they tap. All players without an account behind one address share `TURNS_PER_ADDRESS`, so a whole class on one Wi-Fi can play.
- With `JUDGE_PASS` set, the last fifth of the day is kept for people who have the pass.
- One address can make 150 requests a minute, and one answer can be 25 seconds.
- Other websites are turned away. A program can pretend to be our page, so the daily limit is the one that counts.
