/**
 * Sends the "forgot password" emails of JEEVERSE from your own Gmail. It runs in your Google account, for free,
 * and can only send emails: it cannot read your mailbox. A personal account may send to 100 addresses a day.
 *
 * 1. Open script.google.com, New project, and paste this file.
 * 2. Project Settings, Script properties: add SECRET with a long random text (at least 24 characters).
 * 3. Deploy, New deployment, type Web app. Execute as: Me. Who has access: Anyone. Allow it to send emails.
 * 4. On Render, set MAIL_SCRIPT_URL to the web app address (it ends in /exec) and MAIL_SCRIPT_SECRET to the same text.
 */
function doPost(e) {
  try {
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET')
    var mail = JSON.parse(e.postData.contents)
    if (!secret || secret.length < 24 || mail.secret !== secret) return answer({ ok: false, error: 'wrong secret' })
    if (MailApp.getRemainingDailyQuota() < 1) return answer({ ok: false, error: 'daily limit reached' })
    MailApp.sendEmail({ to: String(mail.to), subject: String(mail.subject), body: String(mail.text), name: 'JEEVERSE' })
    return answer({ ok: true })
  } catch (error) {
    return answer({ ok: false, error: String(error) })
  }
}

function answer(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)
}
