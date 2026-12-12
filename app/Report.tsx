import { useState, useRef, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { LocateFixed, Mic, Sparkles, Camera } from 'lucide-react'
import { categories, areas, roads, centers, distance } from '../lib/model'
import { Point } from '../lib/geo'
import { Row, Lang, AI, Send, Notify, dictate, upload } from '../lib/ui'
import { Pick } from './Elements'
async function reduce(file: File) {
  if (!file.type.startsWith('image/')) return file
  const img = await createImageBitmap(file),
    c = document.createElement('canvas'),
    scale = Math.min(1, 960 / img.width)
  c.width = img.width * scale
  c.height = img.height * scale
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  const blob = await new Promise<Blob | null>((ok) =>
    c.toBlob(ok, 'image/jpeg', 0.72),
  )
  return blob ? new File([blob], 'compressed.jpg', { type: blob.type }) : file
}
export default function Report({
  pin,
  locate,
  ai,
  lang,
  send,
  notify,
  rows,
  refresh,
  choose,
  busy,
}: {
  pin?: Point
  locate: (p: Point) => void
  ai: AI
  lang: Lang
  send: Send
  notify: Notify
  rows: Row[]
  refresh: () => Promise<void>
  choose: Notify
  busy: boolean
}) {
  const t = useTranslations()
  const [category, cat] = useState(categories[0]),
    [road, setRoad] = useState(roads[0]),
    [area, setArea] = useState(areas[0]),
    [place, setPlace] = useState(''),
    [original, write] = useState(''),
    [description, edit] = useState(''),
    [analysis, result] = useState(''),
    [preview, review] = useState(false),
    [consent, allow] = useState(false),
    [compressed, compress] = useState(false),
    [file, attach] = useState<File>(),
    [saving, save] = useState(false),
    [recording, record] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((track) => track.stop())
    },
    [],
  )
  async function voice() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = (recorder.current = new MediaRecorder(stream))
      rec.ondataavailable = (e) =>
        attach(
          new File([e.data], 'voice.webm', { type: e.data.type.split(';')[0] }),
        )
      rec.onstop = () => {
        record(false)
        stream.getTracks().forEach((track) => track.stop())
      }
      rec.start()
      record(true)
      setTimeout(() => {
        if (rec.state === 'recording') rec.stop()
      }, 30000)
    } catch {
      notify('Microphone unavailable')
    }
  }
  async function analyze() {
    const out = await ai(
      'report',
      original + ' ' + place + ' ' + road,
      file ? { file: compressed ? await reduce(file) : file } : {},
    )
    result(
      out
        ? JSON.stringify(out, null, 2)
        : 'AI unavailable, using sample data · Manual draft',
    )
    if (out?.issues?.length) cat(out.issues[0].category)
    edit(out?.summary || original)
  }
  async function submit() {
    if (!pin || !consent || saving) return
    save(true)
    const id = await send({
      action: 'submit',
      category,
      area,
      road,
      place,
      original,
      description,
      ai: analysis,
      lng: pin[0],
      lat: pin[1],
      consent,
    })
    if (id) {
      let ok = true
      if (file)
        try {
          ok = await upload(
            id,
            compressed ? await reduce(file) : file,
            'Before',
            description,
          )
          await refresh()
        } catch {
          ok = false
        }
      choose(id)
      notify(
        ok
          ? 'Report submitted · ' + id
          : 'Report saved. Evidence failed, retry in report.',
      )
    }
    save(false)
  }
  const matches = pin
    ? rows.filter(
        (r) =>
          r.category === category &&
          distance(r, { lng: pin[0], lat: pin[1] }) < 250 &&
          Date.now() - r.time < 30 * 86400000,
      )
    : []
  return (
    <>
      {preview ? (
        <>
          <h3>{t('review')}</h3>
          <div className="card">
            {category} · {road} · {area}
            <p>
              {place} · {pin?.join(', ')}
            </p>
            <small>
              Original · {original} {file?.name}
            </small>
          </div>
          <label>
            Public description
            <textarea
              value={description}
              maxLength={2500}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          {matches.length > 0 && (
            <div className="card">
              Possible duplicates within 250 m ·{' '}
              {matches.map((x) => x.id).join(', ')}. Staff must review.
            </div>
          )}
          <button
            className="primary"
            disabled={description.trim().length < 4 || saving}
            onClick={submit}
          >
            {t('submit')}
          </button>
          <button onClick={() => review(false)}>Edit details</button>
        </>
      ) : (
        <>
          <div className="grid2">
            <Pick
              name="Category"
              list={categories}
              value={category}
              change={cat}
            />
            <Pick
              name="Road"
              list={[...roads, 'Bridge', 'Flyover', 'Drainage']}
              value={road}
              change={setRoad}
            />
          </div>
          <Pick
            name="Area"
            list={areas}
            value={area}
            change={(s) => {
              setArea(s)
              locate([...centers[areas.indexOf(s)]])
            }}
          />
          <label>
            Landmark and direction
            <input
              maxLength={160}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="Near market, northbound"
            />
          </label>
          <p className="sub">
            Tap the map to place a pin or use GPS. Public locations are visible
            to everyone.
          </p>
          <button
            className="card"
            onClick={() =>
              navigator.geolocation.getCurrentPosition(
                (p) => locate([p.coords.longitude, p.coords.latitude]),
                () => notify('GPS unavailable. Tap the map.'),
              )
            }
          >
            <LocateFixed size={17} />
            {pin ? pin.map((x) => x.toFixed(5)).join(', ') : 'Use my location'}
          </button>
          <label>
            {t('description')}
            <textarea
              maxLength={2000}
              value={original}
              onChange={(e) => {
                write(e.target.value)
                edit(e.target.value)
                result('')
              }}
            />
          </label>
          <div className="row">
            <button
              onClick={() =>
                dictate(
                  lang,
                  (s) => {
                    write(s)
                    edit(s)
                  },
                  notify,
                )
              }
            >
              <Mic size={16} />
              Dictate
            </button>
            <button onClick={voice}>
              {recording ? 'Stop recording' : 'Record voice'}
            </button>
          </div>
          <label>
            <span className="row">
              <Camera size={17} />
              Photo, audio or short video · 10 MB
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,audio/*,video/mp4,video/webm"
              onChange={(e) => attach(e.target.files?.[0])}
            />
          </label>
          {file && (
            <button onClick={() => attach(undefined)}>
              Remove {file.name}
            </button>
          )}
          <label className="row">
            <input
              type="checkbox"
              checked={compressed}
              onChange={(e) => compress(e.target.checked)}
            />
            Compress images before sending (only compressed copy retained)
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => allow(e.target.checked)}
            />
            I consent to location and evidence storage. AI analysis sends
            selected data to Google. No personal details.
          </label>
          <button
            className="card"
            disabled={!consent || busy || (!original && !file)}
            onClick={analyze}
          >
            <Sparkles size={17} />
            Draft with Gemini
          </button>
          <button
            className="primary"
            disabled={
              !pin ||
              !place.trim() ||
              !consent ||
              busy ||
              recording ||
              (!original && !file)
            }
            onClick={() => review(true)}
          >
            {t('review')}
          </button>
        </>
      )}
      {analysis && (
        <div className="card">
          <strong>AI observations · unverified</strong>
          <pre className="whitespace-pre-wrap text-xs">{analysis}</pre>
        </div>
      )}
    </>
  )
}
