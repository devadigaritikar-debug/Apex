'use client'
import './map.css'
import './simple.css'
import Explore from './Explore'
import { town as localCenter } from '../lib/town'
import Assistant from './Assistant'
import { Moon, Sun } from 'lucide-react'
import Landing from './Landing'
import { town, flow } from '../lib/town'
import dynamic from 'next/dynamic'
import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  House,
  Map as MapIcon,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  Plus,
  Bell,
  Settings2,
  Search,
  SlidersHorizontal,
  Layers,
  Route,
  X,
  Mic,
  MapPin,
  Activity,
  Play,
  Pause,
  Info,
} from 'lucide-react'
import { NextIntlClientProvider, useTranslations } from 'next-intl'
import { motion } from 'framer-motion'
import * as Dialog from '@radix-ui/react-dialog'
import {
  categories,
  areas,
  roads,
  stages,
  centers,
  color,
  colors,
} from '../lib/model'
import { Point, paths, impact, point } from '../lib/geo'
import { localized, simulated } from '../lib/workflow'
import {
  AI,
  Row,
  Lang,
  messages,
  Send,
  layers,
  dictate,
  speak,
} from '../lib/ui'
import { Item, Pick } from './Elements'
import Report from './Report'
import Detail from './Detail'
import Authority from './Authority'
import Services from './Services'
const MapView = dynamic(() => import('./Map'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 animate-pulse bg-slate-800" />
  ),
})
const nav = [
  ['home', House],
  ['map', MapIcon],
  ['list', ClipboardList],
  ['services', Landmark],
  ['desk', LayoutDashboard],
] as const
const initial = {
  category: '',
  status: '',
  area: '',
  road: '',
  from: '',
  to: '',
}
export default function Page() {
  const [lang, setLang] = useState<Lang>('en')
  return (
    <NextIntlClientProvider
      locale={lang}
      messages={messages[lang]}
      timeZone="Asia/Kolkata"
    >
      <Home lang={lang} language={setLang} />
    </NextIntlClientProvider>
  )
}
function Home({ lang, language }: { lang: Lang; language: (x: Lang) => void }) {
  const t = useTranslations()
  const [rows, setRows] = useState<Row[]>([]),
    [role, setRole] = useState('citizen'),
    [demo, setDemo] = useState(false)
  const [panel, open] = useState('home'),
    [selected, select] = useState(''),
    [theme, setTheme] = useState('light'),
    [large, enlarge] = useState(false),
    [plain, simplify] = useState(false)
  const [enabled, setLayers] = useState(['Incidents', 'Places']),
    [focus, fly] = useState<Point>(town),
    [pin, setPin] = useState<Point>(),
    [route, setRoute] = useState<Point[]>([])
  const [from, start] = useState(5),
    [to, end] = useState(2),
    [filters, filter] = useState(initial),
    [q, query] = useState(''),
    [days, slide] = useState(65),
    [play, animate] = useState(false)
  const [palette, show] = useState(false),
    [message, notify] = useState(''),
    [busy, wait] = useState(false),
    [water, setWater] = useState(12),
    [updated, stamp] = useState(0),
    [ready, loaded] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/civic')
      if (!res.ok) throw Error()
      const d = await res.json()
      setRows(d.rows)
      setRole(d.role)
      setDemo(d.demo)
      loaded(true)
    } catch {
      notify('Database unavailable. Refresh to retry.')
    }
  }, [])
  useEffect(() => {
    refresh()
    const id = new URLSearchParams(location.search).get('id')
    if (id) {
      select(id)
      open('detail')
    }
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      navigator.serviceWorker.register('/sw.js')
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show(true)
      }
      if (e.key === 'Escape' && !document.querySelector('[role=dialog]'))
        open('home')
    }
    window.addEventListener('keydown', key)
    const timer = setInterval(refresh, 45000)
    return () => {
      window.removeEventListener('keydown', key)
      clearInterval(timer)
    }
  }, [refresh])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => notify(''), 4800)
      return () => clearTimeout(timer)
    }
  }, [message])
  useEffect(() => {
    if (play) {
      const timer = setInterval(() => slide((x) => (x >= 65 ? 1 : x + 1)), 350)
      return () => clearInterval(timer)
    }
  }, [play])
  useEffect(() => {
    const update = () => {
      setWater(simulated.read(Date.now()).water)
      stamp(Date.now())
    }
    update()
    const timer = setInterval(update, 5000)
    return () => clearInterval(timer)
  }, [])
  const send: Send = async (body) => {
    try {
      const res = await fetch('/api/civic', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      const d = await res.json()
      if (!res.ok) throw Error(d.error)
      await refresh()
      return d.id || 'ok'
    } catch (e) {
      notify(String(e))
      return ''
    }
  }
  useEffect(() => {
    const mode = localStorage.getItem('civic-theme')
    if (mode) setTheme(mode)
  }, [])
  const request = useRef<AbortController | null>(null)
  const ai: AI = async (task, text, fields = {}) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    wait(true)
    try {
      const f = new FormData()
      for (const [k, v] of Object.entries({
        ...fields,
        lang,
        text,
        consent: 'true',
      }))
        f.set(k, v)
      const res = await fetch('/api/ai/' + task, {
          method: 'POST',
          body: f,
          signal: controller.signal,
        }),
        d = await res.json()
      if (d.result) return d.result
    } catch {
    } finally {
      if (request.current === controller) {
        wait(false)
        request.current = null
      }
    }
    if (controller.signal.aborted) return null
    notify('AI unavailable. You can still write a report manually.')
    return null
  }
  const centered = useRef(false)
  useEffect(() => {
    if (!centered.current && selected && rows.length) {
      const record = rows.find((x) => x.id === selected)
      if (record) fly(point(record))
      centered.current = true
    }
  }, [rows, selected])
  const [trip, title] = useState(''),
    [alarm, alerting] = useState(false)
  const finish = () => {
    alerting(false)
    title('')
    setRoute([])
  }
  useEffect(() => {
    if (!alarm) return
    const timer = setTimeout(() => {
      finish()
      setLayers(['Incidents', 'Places'])
      open('map')
      fly([...town])
      notify('Simulation complete')
    }, 20000)
    return () => clearTimeout(timer)
  }, [alarm])
  function showTrip(path: Point[], name: string, drill: boolean) {
    go('closed')
    title(path.length === 1 ? name : 'Bus stand → ' + name)
    setLayers([
      'Places',
      ...(enabled.includes('Service roads') ? ['Service roads'] : []),
    ])
    if (path.length === 1) {
      setRoute([])
      fly(path[0])
    } else setRoute(path)
    alerting(drill)
    if (drill)
      try {
        const ctx = new AudioContext()
        for (const [i, f] of [523, 659, 784].entries()) {
          const osc = ctx.createOscillator(),
            gain = ctx.createGain(),
            at = ctx.currentTime + i * 0.23
          osc.frequency.value = f
          gain.gain.setValueAtTime(0.06, at)
          gain.gain.exponentialRampToValueAtTime(0.001, at + 0.21)
          osc.connect(gain).connect(ctx.destination)
          osc.start(at)
          osc.stop(at + 0.22)
        }
        setTimeout(() => ctx.close(), 1100)
      } catch {
        notify('Sound unavailable · visual demo active')
      }
  }
  const go = (s: string) => {
    if (trip) {
      finish()
      setLayers(['Incidents', 'Places'])
    }
    if (s === 'explore') {
      fly([...localCenter])
      setLayers((a) => Array.from(new Set([...a, 'Places'])))
    }
    if (s !== panel) request.current?.abort()
    open(s)
    show(false)
    if (s === 'map' && panel === 'home') fly(town)
    if (s !== 'detail') history.replaceState(null, '', '/')
    if (s === 'report' && panel !== 'report') {
      setPin(undefined)
      fly(town)
    }
    if (s === 'home') {
      setLayers(['Incidents', 'Places'])
      query('')
      filter(initial)
      setRoute([])
      animate(false)
      slide(65)
    }
  }
  const track = (value: string) => {
    if (!value) {
      query('')
      filter(initial)
      go('list')
      return
    }
    const found = rows.find((x) => x.id.toLowerCase() === value.toLowerCase())
    if (found) choose(found.id)
    else {
      filter(initial)
      slide(65)
      query(value)
      go('list')
    }
  }
  const choose = (id: string) => {
    const r = rows.find((x) => x.id === id)
    if (r) fly(point(r))
    select(id)
    go('detail')
    history.replaceState(null, '', '/?id=' + id)
  }
  const toggle = (s: string) =>
    setLayers((a) => (a.includes(s) ? a.filter((x) => x !== s) : [...a, s]))
  const visible = useMemo(
    () =>
      rows.filter(
        (r) =>
          [
            r.id,
            r.place,
            r.category,
            r.area,
            r.road,
            r.description,
            r.mine ? 'mine' : '',
          ]
            .join(' ')
            .toLowerCase()
            .includes(q.toLowerCase()) &&
          (['category', 'status', 'area', 'road'] as const).every(
            (k) => !filters[k] || filters[k] === r[k],
          ) &&
          (!filters.from || r.time >= Date.parse(filters.from)) &&
          (!filters.to || r.time < Date.parse(filters.to) + 86400000) &&
          (days === 65 || r.time > Date.now() - days * 86400000),
      ),
    [q, filters, days, rows],
  )
  const r = rows.find((x) => x.id === selected)
  const controls = { ai, send, notify, refresh, lang, rows, role, choose, busy }
  const voice = () =>
    dictate(
      lang,
      (s) => {
        const match = [
          'report',
          'map',
          'list',
          'services',
          'desk',
          'layers',
          'route',
        ].find(
          (k) =>
            s.toLowerCase().includes(t(k).toLowerCase()) ||
            s.toLowerCase().includes(k),
        )
        if (match) go(match)
        else {
          query(s)
          go('list')
        }
      },
      notify,
    )
  const list = (data: Row[]) =>
    data.length ? (
      data.map((x) => <Item r={x} key={x.id} choose={choose} />)
    ) : (
      <div className="card stack">
        <MapPin />
        No matching reports
        <button
          onClick={() => {
            query('')
            filter(initial)
            slide(65)
          }}
        >
          Clear filters
        </button>
      </div>
    )
  const search = (
    <div className="search row">
      <Search size={18} />
      <input
        aria-label={t('search')}
        value={q}
        onKeyDown={(e) => {
          if (e.key === 'Enter') track(q)
        }}
        onChange={(e) => query(e.target.value)}
        placeholder={t('search')}
      />
      {q ? (
        <button onClick={() => query('')}>
          <X size={16} />
        </button>
      ) : (
        <button onClick={() => show(true)}>⌘ K</button>
      )}
    </div>
  )
  const tools = (
    <div className="row">
      {[SlidersHorizontal, Layers, Route].map((Icon, i) => {
        const key = ['filters', 'layers', 'route'][i]
        return (
          <button className="glass" key={key} onClick={() => go(key)}>
            <Icon size={16} />
            {t(key)}
          </button>
        )
      })}
    </div>
  )
  return (
    <main className={theme} style={{ fontSize: large ? '17px' : '14px' }}>
      <header>
        <button className="brand !p-0" onClick={() => go('home')}>
          <img src="/mark.svg" alt="" />
          <div>
            Civic<span>Lens</span>
          </div>
        </button>
        <nav>
          {nav.map(([k, I]) => (
            <button
              key={k}
              className={
                panel === k || (k === 'map' && panel === 'closed')
                  ? 'active'
                  : ''
              }
              onClick={() => go(k)}
            >
              <I size={18} />
              {t(k)}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button
            className="icon"
            aria-label="Toggle light and dark mode"
            onClick={() => {
              const mode = theme === 'light' ? 'dark' : 'light'
              setTheme(mode)
              localStorage.setItem('civic-theme', mode)
            }}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button
            className="desktop"
            onClick={() =>
              language(({ en: 'kn', kn: 'hi', hi: 'en' } as const)[lang])
            }
          >
            {lang.toUpperCase()}
          </button>
          <button
            title={t('alerts')}
            className="icon"
            onClick={() => go('alerts')}
          >
            <Bell size={19} />
          </button>
          <button
            className="icon"
            title={t('settings')}
            onClick={() => go('settings')}
          >
            <Settings2 size={20} />
          </button>
          <button className="primary" onClick={() => go('report')}>
            <Plus size={18} />
            {t('report')}
          </button>
        </div>
      </header>
      <div className={'workspace panel-' + panel}>
        {panel === 'home' ? (
          <Landing
            rows={rows}
            go={go}
            choose={choose}
            track={track}
            lang={lang}
          />
        ) : (
          <MapView
            alarm={alarm}
            selected={panel === 'detail' ? selected : undefined}
            picking={panel === 'report'}
            updated={updated}
            rows={visible}
            layers={panel === 'report' ? [] : enabled}
            focus={focus}
            route={route}
            water={water}
            light={theme === 'light'}
            toggle={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            choose={
              panel === 'report'
                ? (id) => {
                    const x = rows.find((r) => r.id === id)
                    if (x) setPin(point(x))
                  }
                : choose
            }
            marker={panel === 'report' ? pin : undefined}
            pin={(p) => {
              if (panel === 'report') {
                setPin(p)
                notify('Pin placed')
              }
            }}
          />
        )}
        {['map', 'closed'].includes(panel) && (
          <div className="hud">
            {trip ? (
              <div
                className={'trip glass ' + (alarm ? 'drill' : '')}
                role="status"
              >
                <strong>
                  {alarm ? 'SIMULATION · Ambulance approaching · ' : ''}
                  {trip}
                </strong>
                <button onClick={() => go('explore')}>
                  {alarm ? 'Stop demo' : 'Back to places'}
                </button>
                {alarm && <div className="progress" />}
              </div>
            ) : (
              <>
                <div className="maptools">{tools}</div>
                <button
                  className="explore primary"
                  onClick={() => go('explore')}
                >
                  <MapPin size={17} />
                  Places & routes
                </button>
              </>
            )}

            {!trip && (
              <>
                <div className="map-place glass">
                  <MapPin size={18} />
                  <select
                    aria-label="Explore area"
                    value={
                      areas[
                        centers.findIndex(
                          (c) =>
                            Math.hypot(c[0] - focus[0], c[1] - focus[1]) < 0.08,
                        )
                      ] || ''
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        fly(centers[areas.indexOf(e.target.value)])
                        filter({ ...filters, area: '' })
                        setRoute([])
                      }
                    }}
                  >
                    <option disabled value="">
                      Choose area
                    </option>
                    {areas.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <button
                  className={
                    'traffic-switch glass ' +
                    (enabled.includes('Traffic') ? 'chosen' : '')
                  }
                  onClick={() => {
                    toggle('Traffic')
                    if (!enabled.includes('Traffic')) {
                      setRoute([])
                      fly([...town])
                    }
                  }}
                >
                  <Activity size={17} />
                  Traffic
                </button>
              </>
            )}
            {!trip && (
              <div className="legend glass">
                {['Urgent review', 'Pending', 'Verified', 'Unassessed'].map(
                  (s, i) => (
                    <small key={s}>
                      <i style={{ background: colors[i] }} />
                      {s}
                    </small>
                  ),
                )}
              </div>
            )}
            <button className="source glass" onClick={() => go('sources')}>
              <Info size={15} />
              {t('sample')} reports · Moodbidri 3D model
            </button>
          </div>
        )}

        {['map', 'closed'].includes(panel) && enabled.includes('Traffic') && (
          <div className="feed glass">
            <strong>Moodbidri · SAMPLE</strong>
            <small> {new Date(updated).toLocaleTimeString()}</small>
            {flow(updated).map((l) => (
              <div key={l.name} className="split">
                <small>{l.name}</small>
                <b>{l.speed} km/h</b>
              </div>
            ))}
          </div>
        )}
        {panel === 'map' && enabled.includes('IoT') && (
          <span className="iot glass">Sample water level · {water} cm</span>
        )}
        {!['home', 'map', 'closed'].includes(panel) && (
          <motion.aside
            key={panel}
            ref={ref}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            className={
              'stack ' +
              (panel === 'map'
                ? 'overview'
                : panel === 'report'
                  ? 'picking'
                  : ['desk', 'detail'].includes(panel)
                    ? 'wide'
                    : '')
            }
          >
            {
              <>
                <div className="split">
                  <h2>
                    {panel === 'detail'
                      ? selected
                      : panel === 'sources'
                        ? 'Data & privacy'
                        : panel === 'explore'
                          ? 'Places & routes'
                          : t(panel)}
                  </h2>
                  <button
                    title="Close"
                    onClick={() =>
                      go(
                        [
                          'report',
                          'desk',
                          'list',
                          'services',
                          'settings',
                          'alerts',
                        ].includes(panel)
                          ? 'home'
                          : 'map',
                      )
                    }
                  >
                    <X size={20} />
                  </button>
                </div>
                {plain && (
                  <p>
                    Choose a report to see what happened. Only people can verify
                    repairs.
                  </p>
                )}
                {panel === 'list' && (
                  <>
                    {search}
                    {tools}
                    <small>
                      {visible.length} reports · {demo ? 'SAMPLE' : role}
                    </small>
                    <div>{list(visible)}</div>
                  </>
                )}
                {panel === 'alerts' && (
                  <>
                    {rows
                      .filter((x) => x.following)
                      .sort(
                        (a, b) => b.events.at(-1)!.time - a.events.at(-1)!.time,
                      )
                      .map((x) => (
                        <div key={x.id} className="card">
                          <Item r={x} choose={choose} />
                          {localized(x.events.at(-1)?.note || '', lang)}
                        </div>
                      ))}
                    {!rows.some((x) => x.following) &&
                      'Follow a report to see progress here.'}
                  </>
                )}
                {panel === 'report' && (
                  <Report
                    {...controls}
                    pin={pin}
                    locate={(p) => {
                      setPin(p)
                      fly(p)
                    }}
                  />
                )}
                {panel === 'detail' &&
                  (r ? (
                    <Detail {...controls} key={r.id} r={r} />
                  ) : ready ? (
                    'Record unavailable'
                  ) : (
                    'Loading…'
                  ))}
                {panel === 'desk' && (
                  <Authority
                    {...controls}
                    demo={demo}
                    visible={visible}
                    search={search}
                    filters={tools}
                  />
                )}
                {panel === 'services' && (
                  <Services
                    ai={ai}
                    busy={busy}
                    lang={lang}
                    showOffices={() => {
                      if (!enabled.includes('Facilities')) toggle('Facilities')
                      fly([...town])
                      go('closed')
                    }}
                  />
                )}
                {panel === 'filters' && (
                  <>
                    {Object.entries({
                      area: areas,
                      road: roads,
                      category: categories,
                      status: stages,
                    }).map(([k, v]) => (
                      <Pick
                        key={k}
                        name={k.toUpperCase()}
                        value={filters[k as keyof typeof filters]}
                        list={v}
                        any
                        change={(s) => {
                          filter({ ...filters, [k]: s })
                          if (k === 'area' && s) fly(centers[areas.indexOf(s)])
                        }}
                      />
                    ))}
                    {(['from', 'to'] as const).map((k) => (
                      <label key={k}>
                        {k}
                        <input
                          type="date"
                          value={filters[k]}
                          onChange={(e) =>
                            filter({ ...filters, [k]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                    <button
                      onClick={() => {
                        filter(initial)
                        query('')
                        slide(65)
                      }}
                    >
                      Reset
                    </button>
                    <button className="primary" onClick={() => go('map')}>
                      Show {visible.length} reports
                    </button>
                  </>
                )}
                {panel === 'layers' && (
                  <>
                    <div className="grid2">
                      {layers.map((k) => (
                        <button
                          aria-pressed={enabled.includes(k)}
                          key={k}
                          className={
                            'card ' + (enabled.includes(k) ? 'chosen' : '')
                          }
                          onClick={() => {
                            toggle(k)
                            if (k === 'Traffic' && !enabled.includes(k))
                              fly([...town])
                          }}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                    <div className="card stack">
                      <div className="split">
                        Past {days === 65 ? 'all' : days} days
                        <button
                          onClick={() => {
                            if (!enabled.includes('Heatmap')) toggle('Heatmap')
                            animate(!play)
                          }}
                        >
                          {play ? <Pause /> : <Play />}
                        </button>
                      </div>
                      <input
                        aria-label="Report days"
                        type="range"
                        min="1"
                        max="65"
                        value={days}
                        onChange={(e) => slide(+e.target.value)}
                      />
                    </div>
                    <small>
                      Sample overlays · cyan traffic · purple repeated issues ·
                      orange work arcs
                    </small>
                  </>
                )}
                {panel === 'explore' && (
                  <Explore
                    rows={rows}
                    show={showTrip}
                    service={enabled.includes('Service roads')}
                    toggle={() => toggle('Service roads')}
                  />
                )}
                {panel === 'route' && (
                  <>
                    <button className="primary" onClick={() => go('explore')}>
                      Moodbidri places & ambulance demo
                    </button>
                    <Pick
                      name="Origin"
                      list={areas}
                      value={areas[from]}
                      change={(x) => start(areas.indexOf(x))}
                    />
                    <Pick
                      name="Destination"
                      list={areas}
                      value={areas[to]}
                      change={(x) => end(areas.indexOf(x))}
                    />
                    <small>
                      SAMPLE · Straight-line scenarios, not navigation. Routes
                      are not certified safe.
                    </small>
                    {from !== to &&
                      paths(centers[from], centers[to]).map((path, i) => {
                        const info = impact(path, rows)
                        return (
                          <div className="card stack" key={i}>
                            <h3>
                              {i ? 'Detour' : 'Direct'} · {info.km} km ·{' '}
                              {info.eta} min
                            </h3>
                            <p>
                              {info.hits.length} open incidents within 160 m
                            </p>
                            <div className="badges">
                              {info.hits.slice(0, 4).map((id) => (
                                <button key={id} onClick={() => choose(id)}>
                                  {id}
                                </button>
                              ))}
                            </div>
                            <button
                              className="primary"
                              onClick={() => {
                                setRoute(path)
                                go('closed')
                              }}
                            >
                              Show on map
                            </button>
                          </div>
                        )
                      })}
                    <button onClick={() => setRoute([])}>Clear route</button>
                  </>
                )}
                {panel === 'settings' && (
                  <>
                    <div className="badges">
                      {(['en', 'kn', 'hi'] as const).map((k, i) => (
                        <button
                          key={k}
                          className={lang === k ? 'chosen' : ''}
                          onClick={() => language(k)}
                        >
                          {['English', 'ಕನ್ನಡ', 'हिंदी'][i]}
                        </button>
                      ))}
                    </div>
                    {['dark', 'light', 'contrast'].map((x) => (
                      <button
                        key={x}
                        className={theme === x ? 'chosen' : ''}
                        onClick={() => setTheme(x)}
                      >
                        {x.toUpperCase()}
                      </button>
                    ))}
                    <button
                      className={large ? 'chosen' : ''}
                      onClick={() => enlarge(!large)}
                    >
                      Large text
                    </button>
                    <button
                      className={plain ? 'chosen' : ''}
                      onClick={() => simplify(!plain)}
                    >
                      Plain language hints
                    </button>
                    <button onClick={voice}>
                      <Mic />
                      Voice navigation
                    </button>
                    <button onClick={() => show(true)}>
                      Commands · Ctrl + K
                    </button>
                    <button onClick={() => go('sources')}>
                      Privacy and data sources
                    </button>
                    <a href="https://islrtc.nic.in/">
                      Indian Sign Language Research and Training Centre ↗
                    </a>
                  </>
                )}
                {panel === 'sources' && (
                  <>
                    <h3>
                      {demo
                        ? 'Sample environment'
                        : 'Live submissions and sample records'}
                    </h3>
                    <p>
                      OpenFreeMap · OpenStreetMap buildings and roads. Terrain
                      from AWS. Incidents marked SAMPLE, simulated road
                      segments, traffic, offices, sensor readings and routes are
                      illustrative.
                    </p>
                    <p>
                      Moodbidri traffic speeds are simulated every 15 seconds.
                      Its 3D streetscape uses illustrative blocks along mapped
                      roads. Sensors update every five seconds. GPS and evidence
                      metadata support review and cannot prove a claim. Only
                      authorized people verify completion.
                    </p>
                    <p>
                      Descriptions, locations and timeline notes are public.
                      Avoid personal information. Contact patterns are masked,
                      but detection is imperfect. Originals stay on this server
                      for the reporter and staff. AI requests share selected
                      content with Google. Use synthetic material in demo mode.
                    </p>
                    <p>
                      Report abuse on a complaint. An administrator can hide or
                      restore it. Use Appeal to request a new review.
                    </p>
                    <a href="https://openfreemap.org/">Map credits ↗</a>
                  </>
                )}
                <hr />
                <button
                  disabled={busy}
                  onClick={() => speak(ref.current?.innerText || '', lang)}
                >
                  {t('voice')}
                </button>
              </>
            }
          </motion.aside>
        )}
      </div>
      {!trip && ['home', 'map', 'closed'].includes(panel) && (
        <Assistant
          rows={rows}
          lang={lang}
          ai={ai}
          busy={busy}
          notify={notify}
          go={go}
          choose={choose}
          toggleTraffic={() => {
            setLayers(['Incidents', 'Traffic'])
            fly([...town])
            go('map')
          }}
          show={(p) => {
            setRoute(p)
            go('closed')
          }}
        />
      )}
      <Dialog.Root open={palette} onOpenChange={show}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-10" />
          <Dialog.Content aria-describedby={undefined} className="dialog stack">
            <Dialog.Title>CivicLens</Dialog.Title>
            {search}
            <button onClick={voice}>
              <Mic />
              Voice navigation
            </button>
            {['report', 'list', 'services', 'desk', 'layers', 'route'].map(
              (k) => (
                <button key={k} onClick={() => go(k)}>
                  {t(k)}
                </button>
              ),
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {(message || busy) && (
        <div role="status" className="toast glass">
          {busy ? (
            <span className="row">
              <span className="spin" />
              Working with Gemini…
              <button className="chip" onClick={() => request.current?.abort()}>
                Cancel
              </button>
            </span>
          ) : (
            message
          )}
        </div>
      )}
    </main>
  )
}
