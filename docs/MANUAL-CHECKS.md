# What only a person can check

## A. Your phone (10 minutes)

Use Chrome on Android or Safari on an iPhone. Write down the phone, what you did and what you saw.

1. Open https://jeeverse-kethan.onrender.com and sign in. Is all text readable without zooming? Does anything move sideways?
2. Dashboard: scroll to the end. Press each tab at the bottom, and More.
3. Tests: start the short mock and answer three questions.
4. Switch on flight mode and answer one more. "Offline: kept on this device" must appear. Switch flight mode off: "Saved" must come back.
5. Close the browser, open the test again. All four answers must be there. Submit it.
6. Play Arc Strike (Kinematics), Lens Bench (Optics) and DropZone (Laws of motion). Do they run smoothly? Can you reach every control with your thumb? Turn the phone sideways once.
7. Ask a doubt: type a question. Does the keyboard cover the box?
8. Settings, Install the app. Open JEEVERSE from the home screen.
9. Switch to the dark theme and look at the dashboard and a test again.

## B. Emails from Gmail

Follow the five steps at the top of [gmail-sender.gs](gmail-sender.gs). In a private window, the /exec address must say "The JEEVERSE mail script is running." If it asks you to sign in or says that access is denied, "Who has access" is not set to "Anyone". Then in Admin, Overview, press **Send me a test email**. After that use "Forgot password?" with your own address.

## C. Google sign-in

1. Open https://console.cloud.google.com, make a project named JEEVERSE.
2. Search for "Google Auth Platform" and press Get started. App name JEEVERSE, your email as support and contact, audience External.
3. Under Branding add the home page `https://jeeverse-kethan.onrender.com` and the privacy page `https://jeeverse-kethan.onrender.com/privacy`. Leave the logo empty: a logo makes Google review the app first.
4. Under Audience press Publish app.
5. Under Clients create a client of type Web application. Authorized redirect URI, exactly: `https://jeeverse-kethan.onrender.com/api/auth/google/callback`
6. In Render, Environment, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Save and deploy.
   At every start the Render log says whether Google accepts the ID, the secret and the redirect address.
7. Sign in with Google once with a new address, and once connect it in Settings of an account you have.

Google changes these pages now and then, so a name may differ a little.

## D. Your admin account

1. In Render open the service, Environment, and show the value of `ADMIN_TOKEN`. If you did not choose it yourself, or anybody else has seen it, replace it first with at least 24 random characters and save.
2. Sign in to JEEVERSE with your own account, not a test account.
3. Open `/admin`, paste the token and press Continue. Never send it to anybody.
4. Look at Overview. The server keeps no copy of what you typed.

## E. A teacher

Send the workbook "JEEVERSE teacher review" and the address of the site. The first sheet explains everything. To make a new copy after the content has changed:

```
npx tsx scripts/review.ts > review.json
python3 scripts/review.py review.json "JEEVERSE teacher review.xlsx"
```

It needs Python with openpyxl. Item 12 of the Stage 1 report is complete when a teacher of each subject has signed.
