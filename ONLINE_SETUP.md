# Turning on Google sign-in and online saves

Without this setup the game works normally, with **Play as a guest** only.
It takes about 10 minutes, it's free, and you do it once.

## 1. Create the Firebase project

1. Go to https://console.firebase.google.com and sign in with your Gmail.
2. Click **Create a project** (or **Add project**). Name it `rebirth-chronicles`.
3. Google Analytics is not needed, so you can turn it off. Click **Create project**.

## 2. Turn on Google sign-in

1. In the left menu: **Build > Authentication**, then **Get started**.
2. Open the **Sign-in method** tab, choose **Google**, and switch it to **Enable**.
3. Pick your Gmail as the **support email**, then click **Save**.
4. Open the **Settings** tab, then **Authorized domains**. `localhost` is already there.
   When the game is published online, add its address here (for example `loqmanmk.github.io`).

## 3. Create the database for saves

1. In the left menu: **Build > Firestore Database**, then **Create database**.
2. Choose a location near your players (for example `eur3 (europe-west)`), then click **Next**.
3. Choose **Start in production mode**, then click **Create**.
4. Open the **Rules** tab. Replace everything with the contents of [firestore.rules](firestore.rules), then click **Publish**.
   These rules let each player read and write only their own save, and open or join a co-op room.

## 4. Connect the game

1. Click the gear icon next to **Project Overview**, then **Project settings**.
2. Under **Your apps**, click the web icon `</>`. Name it `game` (no Firebase Hosting needed), then click **Register app**.
3. Firebase shows a `firebaseConfig` with `apiKey`, `authDomain`, `projectId`, `appId`...
4. In the game folder, copy `.env.example` and name the copy `.env.local`. Fill it in:

   ```
   VITE_FIREBASE_API_KEY=AIza...
   VITE_FIREBASE_AUTH_DOMAIN=rebirth-chronicles-xxxx.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=rebirth-chronicles-xxxx
   VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef
   ```

5. Stop `npm run dev` (Ctrl+C) and start it again.

The title screen now offers **Sign in with Google**.

`.env.local` is not sent to GitHub (it is in `.gitignore`). These values are not passwords:
they are visible in any published web game, and the database rules are what protect the saves.

## 5. Turn on co-op for guests

1. **Authentication > Sign-in method > Add new provider > Anonymous**: switch it to **Enable** and click **Save**.
   Without this, only players signed in with Google can play together.
2. If you published the database rules before co-op existed, do it again: **Firestore > Rules**, replace
   everything with the contents of [firestore.rules](firestore.rules), then click **Publish**.

## How co-op works

- One player presses **O** and chooses **Invite a friend**; the other types the 6-digit code or opens the link.
- The two games then talk directly to each other. Firebase only introduces them, so it stays inside the free plan.
  Like in any direct connection, the two computers can see each other's internet address: play with people you know.
- Each player keeps their own story, save, Homestead, clock and weather. In the Hall of Destiny you see each other, but each fights alone.
- Some strict networks (schools, offices, a few phone networks) block direct connections. Another network usually works.
- Closing or reloading the page ends the game together. Invite again with a new code.
- Developers can test without the real project: run the Firebase emulator (auth on port 9099, Firestore on 8080)
  and start the game with `VITE_FIREBASE_EMULATOR=1`.

## How saves work

- **Guest:** the save stays in this browser.
- **Google:** the save is in this browser and online. It is sent online at most every 15 seconds,
  and right away when you return to the title screen or close the tab.
  When you sign in on another device, the newest save is used.
- **A guest who signs in for the first time** keeps their guest adventure in the new account.
- The guest save and each Google account's save are kept apart, so several people can share one computer.
