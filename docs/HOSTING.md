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
  TURNS_A_DAY=4 NOTES_A_DAY=200 REPLIES_A_DAY=500 STATE_FILE=/home/today.json PLAYERS_FILE=/home/players.db \
  BETTER_AUTH_URL=https://raat-ke-2-baje.azurewebsites.net BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
npm run deploy
```

Set `SARVAM_TTS_MODEL` as well, to the model that Mummy's speakers belong to, or her live answers sound like somebody else. Nani, the watchman and Dadi use the same setting. Without a key, players tap their excuses. To let them speak, add `SARVAM_API_KEY` under Settings, Environment variables in the Azure portal. Never put it in a file or a chat.

F1 is free, with 60 minutes of processor time a day and 5 live connections at once. When a day's allowance runs out, Azure shows an error page until midnight UTC. For a crowd, move to B1, which is paid, and back again afterwards:

```bash
az appservice plan update -g rg-raat-ke-2-baje -n asp-raat-ke-2-baje --sku B1
```

## Signing in by email

Once a mailbox is set, everybody signs in with a 6-digit code before they play. [Better Auth](https://better-auth.com) (MIT) makes and checks the codes, and [Nodemailer](https://nodemailer.com) (MIT-0) sends them. Until then the game opens without signing in.

Any mailbox with SMTP works. A Gmail account is free and commonly allows about 500 mails a day, so use one made for the game, because players see its address:

1. Turn on [2-Step Verification](https://myaccount.google.com/security) for that account.
2. Make an [app password](https://myaccount.google.com/apppasswords).
3. In the Azure portal, under Settings, Environment variables, add `SMTP_USER` (the Gmail address) and `SMTP_PASSWORD` (the app password), then press Apply. Never put the password in a file or a chat.

## The list of players

Registered emails are in a SQLite file, `/home/players.db`. `/home` lasts through restarts and new versions. SQLite cannot lock files there, so the server works on a local copy and replaces the file after each sign-in. Run one instance only, which is all that F1 allows. To read it:

```bash
TOKEN=$(az account get-access-token --query accessToken -o tsv)
curl -sf -H "Authorization: Bearer $TOKEN" https://raat-ke-2-baje.scm.azurewebsites.net/api/vfs/players.db -o players.db
sqlite3 players.db 'SELECT email, createdAt FROM user'
```

Git ignores `*.db`. These are people's addresses, so delete your copy when you are done.

## What limits the Sarvam bill

- `LISTEN_MINUTES_A_DAY` covers all players together. When it is used up, players tap instead, until midnight UTC. `STATE_FILE` keeps the count through a restart. On App Service, `/home` is the folder that lasts.
- Every player gets `TURNS_A_DAY` speaking turns. A turn is 15 minutes with up to 6 minutes of sound, which is a few games. After that they tap.
- Sarvam reads up to `NOTES_A_DAY` notes a day for all players together, and 20 for one player. After that Mummy asks what the note says.
- Mummy makes up at most `REPLIES_A_DAY` answers a day for all players together, and 60 for one player. After that she uses her script. 500 cost about 100 to 150 rupees.
- `TALKS_A_DAY` is how many conversations with Nani, the watchman and Dadi, and games with the neighbours, can start in a day, for all players together. It is 60 unless you set it, and one player gets twelve. One conversation uses roughly ₹1 to ₹1.50 of Sarvam credits, going by our tests, so 60 are about ₹60 to ₹90 a day. After that these levels go on with written answers to tap.
- One address can make 150 requests a minute, and one answer can be 25 seconds.
- Other websites are turned away. A program can pretend to be our page, so the daily limit is the one that counts.
