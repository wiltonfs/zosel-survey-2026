// Saves quiz answers in a Google Sheet. Paste this into the Sheet's Extensions > Apps Script (steps in README.md).
// Every submission adds one row: received, user, status, answers. Nothing is ever changed, removed or read back.
// Turn the Sheet's CSV download into data/ with: npm run import -- <file.csv>
const PEOPLE = ['katarina', 'felix', 'andy', 'renea', 'seth', 'elizabeth', 'jonathan', 'zariah', 'ania'] // same ids as src/data/people.json
const CELL = 45000 // a cell holds at most 50,000 characters, so longer answers continue in the next one
const MAX = 400000

function doPost(e) {
  try {
    const text = e.postData.contents
    if (text.length > MAX) return reply({ ok: false, error: 'Too big' })
    let b
    try { b = JSON.parse(text) } catch (err) { return reply({ ok: false, error: 'Not JSON' }) }
    if (!b || !PEOPLE.includes(b.user)) return reply({ ok: false, error: 'Unknown person' })
    if (!['partial', 'complete'].includes(b.status)) return reply({ ok: false, error: 'Bad status' })
    if (!b.answers || typeof b.answers !== 'object' || Array.isArray(b.answers)) return reply({ ok: false, error: 'No answers' })
    const json = JSON.stringify(b)
    const row = [new Date().toISOString(), b.user, b.status]
    // The ~ stops Sheets from reading a continued cell as a formula or a number. The import removes it.
    for (let i = 0; i < json.length; i += CELL) row.push((i ? '~' : '') + json.slice(i, i + CELL))
    addRow(row)
    return reply({ ok: true })
  } catch (err) {
    console.error(err)
    return reply({ ok: false, error: 'Could not save' })
  }
}

function addRow(row) {
  const lock = LockService.getScriptLock()
  lock.waitLock(15000)
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet()
    const sheet = book.getSheetByName('Answers') || book.insertSheet('Answers')
    if (!sheet.getLastRow()) sheet.appendRow(['received', 'user', 'status', 'answers'])
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row])
    SpreadsheetApp.flush()
  } finally {
    lock.releaseLock()
  }
}

function reply(out) {
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON)
}
