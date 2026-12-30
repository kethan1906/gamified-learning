/**
 * Sends the "forgot password" emails of JEEVERSE from your own Gmail. It runs in your Google account, for free,
 * and can only send emails: it cannot read your mailbox. A personal account may send to 100 addresses a day.
 *
 * 1. Open script.google.com, New project. Delete what is there, paste this whole file, and save.
 * 2. Project Settings (the wheel), Script properties: add SECRET with a long random text (at least 24 characters).
 * 3. Back in the editor choose the function "allow" at the top, press Run, and accept what Google asks.
 * 4. Deploy, New deployment, the wheel, Web app.
 *      Execute as: Me
 *      Who has access: Anyone      (not "Only myself", and not "Anyone with Google account": Google then blocks the site)
 * 5. On Render, set MAIL_SCRIPT_URL to the web app address (it ends in /exec) and MAIL_SCRIPT_SECRET to the same text.
 *
 * To see whether it is open, visit the /exec address in a private window. It must say "The JEEVERSE mail script is running."
 * After any change here: Deploy, Manage deployments, the pencil, Version: New version, Deploy. The address stays the same.
 */
function allow() {
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET')
  console.log('Emails left today: ' + MailApp.getRemainingDailyQuota())
  console.log(secret && secret.length >= 24 ? 'SECRET is set.' : 'SECRET is missing or shorter than 24 characters.')
}

function doGet() {
  return ContentService.createTextOutput('The JEEVERSE mail script is running.')
}

function doPost(e) {
  try {
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET')
    var mail = JSON.parse(e.postData.contents)
    if (!secret || secret.length < 24 || mail.secret !== secret) return answer({ ok: false, error: 'wrong secret' })
    if (MailApp.getRemainingDailyQuota() < 1) return answer({ ok: false, error: 'daily limit reached' })
    if (mail.check) return answer({ ok: true })
    MailApp.sendEmail({ to: String(mail.to), subject: String(mail.subject), body: String(mail.text), name: 'JEEVERSE' })
    return answer({ ok: true })
  } catch (error) {
    return answer({ ok: false, error: String(error) })
  }
}

function answer(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)
}
