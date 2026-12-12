'use client'
import places from '../lib/places.json'
import * as maplibregl from 'maplibre-gl'
import { Map as GLMap, StyleSpecification } from 'maplibre-gl'
import { MapboxOverlay } from '@deck.gl/mapbox'
import {
  ColumnLayer,
  PathLayer,
  ArcLayer,
  ScatterplotLayer,
  TextLayer,
} from '@deck.gl/layers'
import { HeatmapLayer, HexagonLayer } from '@deck.gl/aggregation-layers'
import { TripsLayer } from '@deck.gl/geo-layers'
import { useEffect, useRef, useState } from 'react'
import { blocks, flow } from '../lib/town'
import { Incident, color, distance } from '../lib/model'
import { segments, point, facilities, sensors, Point } from '../lib/geo'
import {
  Plus,
  Minus,
  Compass,
  LocateFixed,
  Sun,
  Moon,
  Mountain,
} from 'lucide-react'
const rgb = (r: Incident): [number, number, number] =>
  [
    [255, 89, 106],
    [255, 173, 66],
    [52, 223, 170],
    [147, 164, 191],
  ][color(r)] as [number, number, number]
function style(light: boolean): StyleSpecification {
  const layers: StyleSpecification['layers'] = [
    {
      id: 'base',
      type: 'background',
      paint: { 'background-color': light ? '#e8f0ec' : '#13263a' },
    },
  ]
  for (const [source, c] of [
    ['park', '#153c40'],
    ['landcover', '#183940'],
    ['water', '#075574'],
  ]) {
    layers.push({
      id: source,
      type: 'fill',
      source: 'osm',
      'source-layer': source,
      paint: {
        'fill-color': light ? (source === 'water' ? '#93d3ef' : '#bddfce') : c,
      },
    })
  }
  for (const [i, list] of [
    ['minor', 'service', 'path', 'track'],
    ['tertiary', 'secondary'],
    ['primary', 'trunk', 'motorway'],
  ].entries()) {
    layers.push({
      id: 'road' + i,
      type: 'line',
      source: 'osm',
      'source-layer': 'transportation',
      filter: ['in', 'class', ...list],
      paint: {
        'line-color': light
          ? ['#fff', '#fcfcff', '#ffd18a'][i]
          : ['#31485f', '#4c6980', '#7595a7'][i],
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          9,
          0.6,
          15,
          3 + i * 3,
          18,
          18 + i * 9,
        ],
      },
    })
  }
  layers.push({
    id: 'buildings',
    source: 'osm',
    'source-layer': 'building',
    type: 'fill-extrusion',
    minzoom: 13,
    paint: {
      'fill-extrusion-color': light ? '#e8e6dd' : '#304660',
      'fill-extrusion-height': [
        '*',
        2.5,
        ['max', 5, ['to-number', ['get', 'render_height'], 6]],
      ],
      'fill-extrusion-opacity': 0.91,
    },
  })
  layers.push({
    id: 'town-model',
    type: 'fill-extrusion',
    source: 'demo-blocks',
    minzoom: 14,
    paint: {
      'fill-extrusion-color': light
        ? [
            'match',
            ['get', 'height'],
            3,
            '#78664d',
            7,
            '#419d74',
            9,
            '#82c76b',
            6,
            '#bee1df',
            10,
            '#eff9ff',
            14,
            '#ffdfbf',
            18,
            '#d6e4f0',
            '#fffdf6',
          ]
        : '#486882',
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': ['get', 'base'],
      'fill-extrusion-vertical-gradient': true,
    },
  })
  layers.push({
    id: 'service-access',
    type: 'line',
    source: 'osm',
    'source-layer': 'transportation',
    filter: ['==', 'class', 'service'],
    layout: { visibility: 'none' },
    paint: {
      'line-color': '#008c80',
      'line-width': 4,
      'line-dasharray': [2, 1],
    },
  })
  for (const source of ['transportation_name', 'place']) {
    const road = source === 'transportation_name'
    layers.push({
      id: source,
      source: 'osm',
      'source-layer': source,
      type: 'symbol',
      layout: {
        'symbol-placement': road ? 'line' : 'point',
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': road ? 12 : 15,
        'text-padding': road ? 18 : 25,
      },
      paint: {
        'text-color': light ? '#35445a' : road ? '#adbed0' : '#effaff',
        'text-halo-color': light ? '#fff' : '#101e2c',
        'text-halo-width': 1.6,
      },
    })
  }
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    light: {
      anchor: 'map',
      color: light ? '#fff7e9' : '#b5c9ff',
      intensity: 0.54,
      position: [1.2, 210, 38],
    },
    sources: {
      'demo-blocks': { type: 'geojson', data: blocks() },
      osm: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution:
          '<a href="https://openfreemap.org">OpenFreeMap</a> © OpenMapTiles © <a href="https://openstreetmap.org/copyright">OSM</a>',
      },
    },
    layers,
  }
}
type Props = {
  alarm: boolean
  rows: Incident[]
  layers: string[]
  light: boolean
  toggle: () => void
  focus: Point
  route: Point[]
  choose: (id: string) => void
  pin: (p: Point) => void
  marker?: Point
  water: number
  selected?: string
  updated: number
  picking: boolean
}
export default function MapView(p: Props) {
  const root = useRef<HTMLDivElement>(null),
    map = useRef<GLMap | null>(null),
    overlay = useRef<MapboxOverlay | null>(null)
  const [flat, setFlat] = useState(false),
    [failed, setFailed] = useState(false),
    [zoom, setZoom] = useState(16),
    [tick, setTick] = useState(0)
  const latest = useRef(p)
  useEffect(() => {
    latest.current = p
  })
  useEffect(() => {
    let m: GLMap
    try {
      maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs')
      m = new maplibregl.Map({
        container: root.current!,
        style: style(latest.current.light),
        center: latest.current.focus,
        zoom: 16,
        pitch: 57,
        bearing: 14,
        maxPitch: 75,
        attributionControl: false,
      })
      map.current = m
      m.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        'bottom-right',
      )
      const deck = new MapboxOverlay({
        interleaved: false,
        layers: [],
      })
      overlay.current = deck
      m.addControl(deck)
      m.on('zoomend', () => setZoom(m.getZoom()))
      m.on('error', (e) => {
        if ('sourceId' in e && e.sourceId === 'osm' && !m.isSourceLoaded('osm'))
          setFailed(true)
      })
      m.on('sourcedata', (e) => {
        if (
          e.sourceId === 'osm' &&
          e.isSourceLoaded &&
          m.querySourceFeatures('osm', { sourceLayer: 'transportation' }).length
        )
          setFailed(false)
      })
      m.on('click', (e) => {
        if ((e.originalEvent.target as HTMLElement)?.closest('.civic-pin'))
          return
        latest.current.pin([e.lngLat.lng, e.lngLat.lat])
      })
    } catch {
      setFailed(true)
    }
    return () => {
      m?.remove()
      map.current = null
    }
  }, [])
  const previousLight = useRef(p.light)
  useEffect(() => {
    if (previousLight.current !== p.light) map.current?.setStyle(style(p.light))
    previousLight.current = p.light
  }, [p.light])
  useEffect(() => {
    map.current?.flyTo({
      center: p.focus,
      zoom: 16,
      duration: 1250,
      offset: [
        innerWidth > 820 ? (p.selected ? 230 : p.picking ? 180 : 0) : 0,
        innerWidth <= 820 && (p.selected || p.picking) ? -145 : 0,
      ],
    })
  }, [p.focus, p.selected, p.picking])
  const incidents = p.layers.includes('Incidents')
  const { rows: records, selected, marker } = p
  useEffect(() => {
    const m = map.current
    if (!m) return
    const drawn = new Map<string, maplibregl.Marker>()
    const redraw = () => {
      const bounds = m.getBounds(),
        z = m.getZoom()
      const groups = new Map<string, Incident[]>()
      const step = 360 / 2 ** (Math.floor(z) + 3)
      for (const r of records) {
        if (
          (!incidents && r.id !== selected) ||
          (!bounds.contains(point(r)) && r.area !== 'Moodbidri')
        )
          continue
        const id =
          z >= 15 || r.id === selected
            ? r.id
            : Math.floor(r.lng / step) + '/' + Math.floor(r.lat / step)
        const group = groups.get(id) || []
        group.push(r)
        groups.set(id, group)
      }
      const keep = new Set<string>()
      for (const group of groups.values()) {
        const r = group[0],
          key = r.id + '-' + group.length
        keep.add(key)
        if (drawn.has(key)) continue
        const el = document.createElement('button')
        el.className =
          'civic-pin ' +
          (group.length > 1 ? 'cluster' : 'status' + color(r)) +
          (r.id === selected ? ' current' : '')
        el.title =
          group.length > 1
            ? group.length + ' reports'
            : r.category + ' · ' + r.place + ' · ' + r.status
        el.setAttribute('aria-label', el.title)
        const inner = document.createElement('span')
        inner.textContent =
          group.length > 1
            ? String(group.length)
            : ['!', '•', '✓', '?'][color(r)]
        el.appendChild(inner)
        el.onclick = (e) => {
          e.stopPropagation()
          if (group.length > 1)
            m.easeTo({ center: point(r), zoom: Math.min(16, z + 2) })
          else latest.current.choose(r.id)
        }
        drawn.set(
          key,
          new maplibregl.Marker({
            element: el,
            anchor: 'bottom',
            subpixelPositioning: true,
            rotationAlignment: 'viewport',
            pitchAlignment: 'viewport',
          })
            .setLngLat(point(r))
            .addTo(m),
        )
      }
      for (const [key, pin] of drawn)
        if (!keep.has(key)) {
          pin.remove()
          drawn.delete(key)
        }
    }
    redraw()
    m.on('moveend', redraw)
    return () => {
      m.off('moveend', redraw)
      for (const pin of drawn.values()) pin.remove()
    }
  }, [records, incidents, selected])
  useEffect(() => {
    if (!marker || !map.current) return
    const pin = new maplibregl.Marker({ color: '#006cbd', draggable: true })
      .setLngLat(marker)
      .addTo(map.current)
    pin.on('dragend', () => {
      const p = pin.getLngLat()
      latest.current.pin([p.lng, p.lat])
    })
    return () => {
      pin.remove()
    }
  }, [marker])

  const services = p.layers.includes('Service roads'),
    landmarks = p.layers.includes('Places')
  useEffect(() => {
    const m = map.current
    if (!m) return
    const update = () => {
      if (m.getLayer('service-access'))
        m.setLayoutProperty(
          'service-access',
          'visibility',
          services ? 'visible' : 'none',
        )
    }
    update()
    m.on('style.load', update)
    return () => {
      m.off('style.load', update)
    }
  }, [services, p.light])
  useEffect(() => {
    const m = map.current
    if (!m || !landmarks) return
    const labels = places.map((place, i) => {
      const el = document.createElement('button')
      el.className =
        'poi-label ' + ([3, 4].includes(i) ? 'health' : i ? '' : 'bus')
      el.textContent =
        ([3, 4].includes(i) ? '✚ ' : i ? '◆ ' : '▣ ') + place.name
      el.onclick = (e) => {
        e.stopPropagation()
        m.flyTo({ center: [place.x, place.y], zoom: 17, pitch: 42 })
      }
      return new maplibregl.Marker({
        element: el,
        anchor: 'top',
        subpixelPositioning: true,
      })
        .setLngLat([place.x, place.y])
        .addTo(m)
    })
    const update = () =>
      labels.forEach((pin, i) => {
        pin.getElement().hidden =
          m.getZoom() < 14.5 || (m.getZoom() < 15.8 && ![0, 1, 3].includes(i))
      })
    update()
    m.on('zoom', update)
    return () => {
      m.off('zoom', update)
      labels.forEach((pin) => pin.remove())
    }
  }, [landmarks])
  useEffect(() => {
    const m = map.current,
      path = p.route
    if (!m || path.length < 2) return
    const bounds = new maplibregl.LngLatBounds()
    path.forEach((c) => bounds.extend(c))
    m.fitBounds(bounds, {
      padding: { top: 105, bottom: 95, left: 45, right: 65 },
      maxZoom: 17,
      pitch: 20,
      duration: 800,
    })
    if (!p.alarm) return
    const el = document.createElement('div')
    el.className = 'vehicle'
    el.textContent = '✚'
    const pin = new maplibregl.Marker({ element: el })
      .setLngLat(path[0])
      .addTo(m)
    const lengths = [0]
    for (let i = 1; i < path.length; i++)
      lengths.push(
        lengths[i - 1] +
          Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
      )
    const start = performance.now()
    let frame = 0
    function move(now: number) {
      const fraction = Math.min(1, (now - start) / 20000),
        d = fraction * lengths.at(-1)!
      let i = 1
      while (i < path.length - 1 && lengths[i] < d) i++
      const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1),
        a = path[i - 1],
        b = path[i]
      pin.setLngLat([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      if (fraction < 1) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => {
      cancelAnimationFrame(frame)
      pin.remove()
    }
  }, [p.route, p.alarm])
  const traffic = p.layers.includes('Traffic'),
    terrain = p.layers.includes('Terrain')
  useEffect(() => {
    if (traffic) {
      const t = setInterval(() => setTick((x) => (x + 2) % 100), 90)
      return () => clearInterval(t)
    }
  }, [traffic])
  useEffect(() => {
    const m = map.current
    if (!m) return
    const update = () => {
      if (terrain && !m.getSource('dem'))
        m.addSource('dem', {
          type: 'raster-dem',
          tiles: [
            'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
          ],
          encoding: 'terrarium',
          tileSize: 256,
          maxzoom: 14,
          attribution: 'AWS Terrain Tiles',
        })
      m.setTerrain(terrain ? { source: 'dem', exaggeration: 1.6 } : null)
    }
    if (m.isStyleLoaded()) update()
    else m.once('idle', update)
    return () => {
      m.off('idle', update)
    }
  }, [terrain, p.light])
  useEffect(() => {
    const on = (s: string) => p.layers.includes(s),
      rows = p.rows
    const groups = new Map<string, Incident[]>(),
      step = 360 / 2 ** (zoom + 3)
    for (const r of rows) {
      const key = Math.floor(r.lng / step) + '/' + Math.floor(r.lat / step)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(r)
    }
    const pins = [...groups.values()].map((g) => ({ ...g[0], count: g.length }))
    const recurring = on('Recurring')
      ? rows.filter((r) =>
          rows.some(
            (s) =>
              s.id !== r.id &&
              s.category === r.category &&
              distance(s, r) < 500,
          ),
        )
      : []
    overlay.current?.setProps({
      layers: [
        on('Road status') &&
          new PathLayer<Incident>({
            id: 'roads',
            data: rows,
            getPath: segments,
            getColor: rgb,
            getWidth: 4,
            widthUnits: 'pixels',
            capRounded: true,
          }),
        on('Heatmap') &&
          new HeatmapLayer<Incident>({
            id: 'heat',
            data: rows,
            getPosition: point,
            radiusPixels: 60,
          }),
        on('Hex density') &&
          new HexagonLayer<Incident>({
            id: 'hex',
            data: rows,
            getPosition: point,
            radius: 160,
            extruded: true,
            elevationScale: 45,
            opacity: 0.7,
          }),
        on('Recurring') &&
          new ScatterplotLayer<Incident>({
            id: 'recurring',
            data: recurring,
            getPosition: point,
            getRadius: 180,
            getFillColor: [174, 108, 255, 110],
          }),
        on('Work zones') &&
          new ArcLayer<Incident>({
            id: 'work',
            data: rows.filter((x) => x.status === 'In progress'),
            getSourcePosition: (r) => segments(r)[0],
            getTargetPosition: (r) => segments(r)[2],
            getWidth: 5,
            getSourceColor: [255, 160, 20],
            getTargetColor: [255, 215, 82],
          }),
        traffic &&
          new PathLayer<ReturnType<typeof flow>[number]>({
            id: 'flow',
            data: flow(p.updated),
            getPath: (d) => d.path,
            getWidth: 7,
            widthUnits: 'pixels',
            getColor: (d) => (d.speed < 20 ? [126, 65, 204] : [4, 125, 176]),
          }),
        traffic &&
          new TripsLayer<ReturnType<typeof flow>[number]>({
            id: 'traffic',
            data: flow(p.updated),
            getPath: (d) => d.path,
            getTimestamps: (d) =>
              d.path.map((_, i) => (100 * i) / (d.path.length - 1)),
            currentTime: tick,
            trailLength: 24,
            getColor: [165, 249, 255],
            widthMinPixels: 4,
          }),
        new PathLayer<Point[]>({
          id: 'route',
          data: p.route.length ? [p.route] : [],
          getPath: (x) => x,
          getWidth: 7,
          widthUnits: 'pixels',
          getColor: p.alarm ? [222, 54, 73] : [82, 82, 224],
        }),
        on('3D columns') &&
          new ColumnLayer<Incident>({
            id: 'columns',
            data: pins,
            getPosition: point,
            getElevation: (r) => (color(r) === 0 ? 95 : 40),
            getFillColor: rgb,
            radius: 13,
            pickable: true,
            onClick: ({ object: r }) => {
              if (r) p.choose(r.id)
            },
            diskResolution: 12,
            opacity: 0.86,
          }),
        new TextLayer<Incident>({
          id: 'alerts',
          characterSet: 'auto',
          data: pins.filter(
            (r) =>
              (on('Inspections') && r.inspection) ||
              (on('Hazards') && color(r) === 0),
          ),
          getPosition: point,
          getPixelOffset: [0, -54],
          getText: (r) =>
            on('Inspections') && r.inspection
              ? r.inspection
              : on('Hazards') && color(r) === 0
                ? r.category
                : '',
          getSize: 12,
          background: true,
          getBackgroundColor: [17, 28, 46],
          backgroundPadding: [6, 4],
          getColor: [255, 255, 255],
        }),
        new TextLayer<Point>({
          id: 'poi',
          characterSet: 'auto',
          data: [
            ...(on('Facilities') ? facilities : []),
            ...(on('IoT') ? sensors : []),
          ],
          getPosition: (x) => x,
          getText: (x) =>
            facilities.includes(x)
              ? '◆ Service centre'
              : '≈ ' + p.water + ' cm',
          getSize: 15,
          background: true,
          getBackgroundColor: [5, 33, 52],
          backgroundPadding: [7, 5],
          getColor: [57, 244, 209],
        }),
      ],
    })
  }, [p, zoom, tick, traffic])
  return (
    <div className="map absolute inset-0">
      <div className="absolute inset-0" ref={root} />
      {failed && (
        <div className="offline">Base map unavailable · Use area or GPS</div>
      )}
      <div className="controls glass stack">
        {[
          <Plus key="a" />,
          <Minus key="b" />,
          <Compass key="c" />,
          <LocateFixed key="d" />,
          flat ? '3D' : '2D',
          p.light ? <Moon key="e" /> : <Sun key="f" />,
          <Mountain key="g" />,
        ].map((icon, i) => (
          <button
            key={i}
            title={
              [
                'Zoom in',
                'Zoom out',
                'Rotate',
                'Recenter',
                'Switch perspective',
                'Day / night',
                'Tilt',
              ][i]
            }
            onClick={() => {
              const m = map.current
              if (m)
                [
                  () => m.zoomIn(),
                  () => m.zoomOut(),
                  () => m.rotateTo(m.getBearing() + 45),
                  () => m.flyTo({ center: p.focus, zoom: 16 }),
                  () => {
                    m.easeTo({ pitch: flat ? 54 : 0 })
                    setFlat(!flat)
                  },
                  p.toggle,
                  () => {
                    m.easeTo({ pitch: 68 })
                    setFlat(false)
                  },
                ][i]()
            }}
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  )
}
