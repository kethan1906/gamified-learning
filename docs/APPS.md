# Downloadable apps: the plan for after Stage 2

Nothing here is built yet. The site can already be installed from the browser as a web app (PWA).

## Recommendation

| Target | Choice | Why |
| --- | --- | --- |
| Android | Capacitor | One code base, a real Play Store app, notifications and deep links. |
| iPhone and iPad | Capacitor, later | The same project. It needs a Mac to build and Apple's yearly developer fee. Apple may refuse an app that is only a website, so notifications and offline notes should come first. |
| Windows | Tauri 2 | An installer of a few megabytes, signed updates and a small attack surface. It uses WebView2, which comes with Windows 11. |

Electron would also work and always brings the same Chromium, but every download carries a whole browser. It is the way back if WebGL in WebView2 turns out to be too slow on students' laptops. **Test that first**, with the heaviest games.

A fully native app would mean writing every 3D game again. Nothing in JEEVERSE needs that.

## What has to change

1. **Address of the API.** The client calls `/api` on its own origin. In an app the files are local, so `src/lib/api.ts` and the match socket need a base address.
2. **Sign-in.** The cookie is SameSite=Strict and the server refuses other origins. Apps need a session token kept in the system's secure storage, sent as a header, and an allowed list of app origins on the server.
3. **Google sign-in** must open the system browser and come back through a deep link. Google blocks it inside embedded views.
4. **Updates.** The shell should check the lowest version the server accepts. Tauri has signed updates; Android updates come through the Play Store.
5. **Privacy.** Stores ask what is collected and need a privacy policy and a way to delete an account. Both exist (`/privacy`, Settings), but no lawyer has read the policy. Many students are under 18, so check the rules for minors before publishing.

An alternative for the first Android release is a Trusted Web Activity: the installed site in a store wrapper. It needs none of points 1 to 3.

## Ready today

Manifest with maskable icons, screenshots and shortcuts; a service worker that keeps only built files, never `/api` or pages; an offline page; safe-area spacing; and one layout that adapts from 320 px to 2560 px.
