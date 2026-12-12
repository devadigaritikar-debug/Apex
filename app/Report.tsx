import { useState, useRef, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { LocateFixed, Mic, Sparkles, Camera } from 'lucide-react'
import { categories, areas, roads, centers, distance } from '../lib/model'
import { Point } from '../lib/geo'
import { Row, Lang, AI, Send, Notify, dictate, upload } from '../lib/ui'
import { voiceFile } from '../lib/voice'
import { suggest } from '../lib/guess'
import { Pick } from './Elements'
async function reduce(file: File) {
  if (!file.type.startsWith('image/')) return file
  const img = await createImageBitmap(file),
    c = document.createElement('canvas'),
    scale = Math.min(1, 960 / Math.max(img.width, img.height))
  c.width = img.width * scale
  c.height = img.height * scale
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  img.close()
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

  const [category, cat] = useState(''),
    [road, setRoad] = useState('Unspecified'),
    [area, setArea] = useState('Moodbidri'),
    [place, setPlace] = useState(''),
    [original, write] = useState(''),
    [description, edit] = useState(''),
    [analysis, result] = useState(''),
    [step, next] = useState(1),
    [consent, allow] = useState(false),
    [file, attach] = useState<File>(),
    [audio, clip] = useState<File>(),
    [saving, save] = useState(false),
    [recording, record] = useState(false),
    [preparing, prepare] = useState(false),
    [error, fail] = useState(''),
    [preview, show] = useState(''),
    [playback, listen] = useState(''),
    [manual, manualOnly] = useState(false),
    [low, compress] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null),
    mounted = useRef(true),
    top = useRef<HTMLDivElement>(null)
  const locked = busy || preparing || recording || saving
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : ''
    show(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => {
    const url = audio ? URL.createObjectURL(audio) : ''
    listen(url)
    return () => URL.revokeObjectURL(url)
  }, [audio])
  useEffect(() => {
    top.current?.closest('aside')?.scrollTo(0, 0)
  }, [step])
  function change(text: string) {
    write(text)
    result('')
    cat('')
    edit('')
    fail('')
  }
  async function analyze(media = file, text = original) {
    prepare(true)
    fail('')
    try {
      const input = media ? await reduce(media) : undefined
      const out = manual
        ? null
        : await ai('report', text, input ? { file: input } : {})
      if (!mounted.current) return
      const transcript = out?.transcript?.trim()
      const request = [text, transcript]
        .filter(Boolean)
        .join(' ')
        .slice(0, 2000)
      if (transcript) write(request)
      const issue = out?.issues?.[0]
      cat(issue?.category || (manual && category) || suggest(request))
      edit((out?.summary || request).slice(0, 2500))
      result(
        out
          ? [
              out.summary,
              ...(out.issues || []).map((x) => x.category + ' · ' + x.reason),
              out.uncertainty,
            ]
              .filter(Boolean)
              .join('\n')
              .slice(0, 6000)
          : '',
      )
      if (!manual && !out)
        fail(
          'Analysis unavailable. Please describe the issue or choose its type below.',
        )
      else if (!issue && !manual)
        fail(
          out?.uncertainty ||
            'Please add more detail so we can identify the problem.',
        )
    } catch {
      fail(
        'Could not read this file. Try a smaller photo or describe the issue.',
      )
    } finally {
      prepare(false)
    }
  }
  async function receive(f: File) {
    if (f.size > 10000000 || !f.size) {
      fail('Choose a file up to 10 MB.')
      return
    }
    if (f.type.startsWith('audio/')) {
      prepare(true)
      try {
        const normalized = await voiceFile(f)
        if (!mounted.current) return
        clip(normalized)
        if (!manual) await analyze(normalized)
      } catch (e) {
        fail(e instanceof Error ? e.message : 'Try recording again.')
      } finally {
        prepare(false)
      }
      return
    }
    if (
      ![
        'image/png',
        'image/jpeg',
        'image/webp',
        'video/mp4',
        'video/webm',
      ].includes(f.type)
    ) {
      fail('Use a JPEG, PNG, WebP, MP4 or WebM file.')
      return
    }
    change(original)
    attach(f)
    if (!manual) await analyze(f)
  }
  async function voice() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      dictate(
        lang,
        (s) => {
          const text = (original + ' ' + s).trim()
          change(text)
          if (!manual) void analyze(file, text)
        },
        notify,
      )
      return
    }
    let stream: MediaStream | undefined
    prepare(true)
    fail('')
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const rec = (recorder.current = new MediaRecorder(stream))
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop())
        if (!mounted.current) return
        record(false)
        void receive(
          new File(chunks, 'voice', {
            type: rec.mimeType.split(';')[0] || 'audio/webm',
          }),
        )
      }
      rec.start()
      record(true)
      setTimeout(() => {
        if (rec.state === 'recording') rec.stop()
      }, 30000)
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop())
      fail(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Microphone blocked. Allow microphone access in the browser, then try again. You can also upload audio.'
          : 'Microphone unavailable. Try an audio file or type your report.',
      )
    } finally {
      prepare(false)
    }
  }
  async function submit() {
    if (!pin || !consent || locked || !category) return
    save(true)
    try {
      const id = await send({
        action: 'submit',
        category,
        area,
        road,
        place: place.trim() || area,
        original,
        description,
        ai: analysis,
        lng: pin[0],
        lat: pin[1],
        consent,
      })
      if (!id) return
      let ok = true
      try {
        if (file)
          ok = await upload(
            id,
            low ? await reduce(file) : file,
            'Before',
            description,
          )
        if (audio) ok = (await upload(id, audio, 'Additional', original)) && ok
      } catch {
        ok = false
      }
      await refresh()
      choose(id)
      notify(
        ok
          ? 'Report submitted · ' + id
          : 'Report saved. Evidence upload failed. Retry from the report.',
      )
    } finally {
      save(false)
    }
  }
  const matches = pin
    ? rows.filter(
        (r) =>
          r.category === category &&
          distance(r, { lng: pin[0], lat: pin[1] }) < 250 &&
          Date.now() - r.time < 30 * 86400000,
      )
    : []
  const type = (
    <Pick
      name="Issue type · change if needed"
      list={['Choose an issue', ...categories]}
      value={category || 'Choose an issue'}
      change={(s) => cat(categories.includes(s) ? s : '')}
    />
  )
  return (
    <>
      <div ref={top} className="step">
        Step {step} of 3 ·{' '}
        {['What happened?', 'Where is it?', 'Check your report'][step - 1]}
      </div>
      {step === 1 ? (
        <div className="stack input-step">
          <button
            className="chip"
            disabled={locked}
            onClick={() => {
              manualOnly(true)
              change('There is a deep pothole near the bus stand.')
              cat('Pothole')
              edit(
                'Please inspect and repair the reported pothole near Moodbidri bus stand.',
              )
              locate([...centers[5]])
              setPlace('Bus stand · SAMPLE')
              setArea('Moodbidri')
              next(3)
            }}
          >
            Try a sample report · no AI
          </button>
          <small>
            {manual
              ? 'Manual mode. No content goes to Gemini.'
              : 'Adding a photo, recording or creating a draft sends selected content to Gemini. Avoid personal details.'}
          </small>
          <label className="drop">
            <input
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/*"
              disabled={locked}
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void receive(f)
              }}
            />
            {file?.type.startsWith('image') && preview ? (
              <img alt="Selected evidence" src={preview} />
            ) : (
              <Camera size={28} />
            )}
            <strong>{file ? 'Replace attachment' : 'Add a photo'}</strong>
            <span>{file?.name || 'Photo, video or audio · up to 10 MB'}</span>
          </label>
          {file && (
            <button
              disabled={locked}
              onClick={() => {
                attach(undefined)
                change(original)
              }}
            >
              Remove attachment
            </button>
          )}
          <label>
            {t('description')}
            <textarea
              maxLength={2000}
              disabled={locked}
              value={original}
              onChange={(e) => change(e.target.value)}
              placeholder="For example, rainwater is blocking the bus stand entrance."
            />
          </label>
          <button
            className={recording ? 'recording' : 'card'}
            disabled={busy || preparing}
            onClick={voice}
          >
            <Mic size={18} />
            {recording
              ? 'Stop recording'
              : manual
                ? 'Record a voice note'
                : 'Speak instead of typing'}
          </button>
          <button
            className="link"
            disabled={locked}
            onClick={() =>
              dictate(
                lang,
                (s) => {
                  change((original + ' ' + s).trim())
                },
                notify,
              )
            }
          >
            Use browser dictation
          </button>
          {audio && (
            <>
              <audio src={playback} controls />
              <button disabled={locked} onClick={() => clip(undefined)}>
                Remove voice note
              </button>
            </>
          )}
          {error && (
            <p role="alert" className="card">
              {error}
            </p>
          )}
          {analysis && (
            <div className="ai-draft stack">
              <strong className="row">
                <Sparkles size={17} />
                Gemini suggests · {category || 'Needs details'}
              </strong>
              <p>{description}</p>
              <small>AI draft · you can edit before sending</small>
            </div>
          )}
          {(error || manual || analysis) && type}
          <button
            className="primary"
            disabled={locked || (!original.trim() && !file && !audio)}
            onClick={async () => {
              if (!description && !analysis && !error) {
                await analyze()
                if (!mounted.current) return
              } else if (!description) edit(original)
              next(2)
            }}
          >
            {analysis || manual || error
              ? 'Choose location'
              : 'Create report from description'}
          </button>
          <label className="row">
            <input
              type="checkbox"
              checked={manual}
              disabled={locked}
              onChange={(e) => {
                manualOnly(e.target.checked)
                change(original)
              }}
            />
            Write manually without Gemini
          </label>
          {file?.type.startsWith('image') && (
            <label className="row">
              <input
                type="checkbox"
                checked={low}
                onChange={(e) => compress(e.target.checked)}
              />
              Save only a compressed copy of the photo
            </label>
          )}
        </div>
      ) : step === 2 ? (
        <>
          <p>Tap the map or use GPS. Drag the blue pin to correct it.</p>
          <button
            className="card"
            onClick={() =>
              navigator.geolocation?.getCurrentPosition(
                (p) => {
                  const pos: Point = [p.coords.longitude, p.coords.latitude]
                  const d = centers.map((c) =>
                    distance(
                      { lng: c[0], lat: c[1] },
                      { lng: pos[0], lat: pos[1] },
                    ),
                  )
                  setArea(areas[d.indexOf(Math.min(...d))])
                  locate(pos)
                },
                () => notify('GPS blocked. Choose a point on the map.'),
                { timeout: 9000 },
              )
            }
          >
            <LocateFixed size={17} />
            Use my location
          </button>
          <Pick
            name="Area"
            list={areas}
            value={area}
            change={(s) => {
              setArea(s)
              locate([...centers[areas.indexOf(s)]])
            }}
          />
          <button
            className="link"
            onClick={() =>
              locate(pin ? [...pin] : [...centers[areas.indexOf(area)]])
            }
          >
            {pin
              ? 'Pin · ' + pin[1].toFixed(5) + ', ' + pin[0].toFixed(5)
              : 'Use ' + area + ' centre'}
          </button>
          <label>
            Landmark or direction (optional)
            <input
              value={place}
              maxLength={160}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="Near the bus stand"
            />
          </label>
          <details>
            <summary>Road details (optional)</summary>
            <Pick
              name="Road"
              list={[...roads, 'Bridge', 'Flyover', 'Drainage']}
              value={road}
              change={setRoad}
            />
          </details>
          <button className="primary" disabled={!pin} onClick={() => next(3)}>
            {t('review')}
          </button>
        </>
      ) : (
        <div className="stack review-step">
          <div className="card">
            {place ? place + ' · ' : ''}
            {area}
            <br />
            <small>
              {pin?.[1].toFixed(5)}, {pin?.[0].toFixed(5)}
            </small>
          </div>
          {error && <small>{error}</small>}
          {type}
          <label>
            {analysis
              ? 'Gemini draft · edit before sending'
              : 'Public description'}
            <textarea
              value={description}
              maxLength={2500}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          {matches.length > 0 && (
            <div className="card">
              Similar reports nearby · {matches.map((x) => x.id).join(', ')}.
              Staff will review.
            </div>
          )}
          <label className="row">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => allow(e.target.checked)}
            />
            I agree to share this description and pin publicly and store the
            evidence for staff review.
          </label>
          <button
            className="primary"
            disabled={
              !consent || !category || description.trim().length < 4 || locked
            }
            onClick={submit}
          >
            {t('submit')}
          </button>
        </div>
      )}
      {step > 1 && (
        <button disabled={saving} onClick={() => next(step - 1)}>
          Back
        </button>
      )}
    </>
  )
}
