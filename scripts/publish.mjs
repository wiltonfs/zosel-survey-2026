// Packs the results for the website: keeps only what its pages show, adds the headshots, and encrypts it all.
//   node scripts/publish.mjs [results.json] [data folder] [output file]     (defaults: analysis/out/results.json, data, public/results.bin)
// The key is made once and kept in <data folder>/site-key.txt. It is part of the link and must never be committed.
import { webcrypto as crypto } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const SITE = 'https://wiltonfs.github.io/zosel-survey-2026/'
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]))
const each = (o, f) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, f(v)]))
const MAP = ['questions', 'xy', 'share', 'leans', 'groups', 'moved', 'chance']

/** Lists every field that may leave this computer. Anything new in results.json stays out until it is added here. */
export function trim(r) {
  return {
    ...pick(r, ['people', 'taste', 'answers', 'stats', 'minutes', 'longest', 'big5', 'bounds', 'toy']),
    sections: each(r.sections, (s) => pick(s, [...MAP, 'agreement', 'lone'])),
    family: { ...pick(r.family, ['traits', 'votes', 'colors', 'maps']), ...(r.family.lenses && { lenses: each(r.family.lenses, (m) => pick(m, MAP)) }) },
    faces: pick(r.faces, ['xy', 'share', 'agree', 'sets', 'score', 'gender']),
    age: pick(r.age, ['order', 'top', 'strong', 'luck', 'chance']),
    bench: pick(r.bench, ['ranks']),
    show: pick(r.show, ['hide', 'parents', 'children', 'groups']),
  }
}
export async function encrypt(text, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), k = await crypto.subtle.importKey('raw', Buffer.from(key, 'base64url'), 'AES-GCM', false, ['encrypt'])
  return Buffer.concat([iv, Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, Buffer.from(text)))])
}
export async function pack(results, data, out) {
  const r = JSON.parse(fs.readFileSync(results, 'utf8')), site = trim(r)
  site.photos = {}
  for (const [id, n] of Object.entries(r.show.faces ?? {})) {
    const f = path.join(data, 'people', `${n}.jpg`)
    if (r.people.includes(id) && fs.existsSync(f)) site.photos[id] = `data:image/jpeg;base64,${fs.readFileSync(f, 'base64')}`
  }
  const file = path.join(data, 'site-key.txt')
  if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url'))
  const key = fs.readFileSync(file, 'utf8').trim()
  fs.writeFileSync(out, await encrypt(JSON.stringify(site), key))
  return { key, photos: Object.keys(site.photos).length }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [results = 'analysis/out/results.json', data = 'data', out = 'public/results.bin'] = process.argv.slice(2)
  const { key, photos } = await pack(results, data, out)
  console.log(`${out}: ${Math.round(fs.statSync(out).size / 1024)} KB, encrypted, with ${photos} photos\n\nLink for the family:   ${SITE}#k=${key}\nOn this computer:      http://localhost:8792/#k=${key}   (npm run site)`)
}
