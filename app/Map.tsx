'use client'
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
import { Incident, color, centers, colors, distance } from '../lib/model'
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
      paint: { 'background-color': light ? '#e6e9ee' : '#13263a' },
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
          ? ['#fff', '#fcfcff', '#a9becb'][i]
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
      'fill-extrusion-color': light ? '#d3dae4' : '#304660',
      'fill-extrusion-height': [
        '*',
        2.5,
        ['max', 5, ['to-number', ['get', 'render_height'], 6]],
      ],
      'fill-extrusion-opacity': 0.91,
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
    sources: {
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
}
export default function MapView(p: Props) {
  const root = useRef<HTMLDivElement>(null),
    map = useRef<GLMap | null>(null),
    overlay = useRef<MapboxOverlay | null>(null)
  const [flat, setFlat] = useState(false),
    [failed, setFailed] = useState(false),
    [zoom, setZoom] = useState(14.8),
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
        center: centers[0],
        zoom: 14.8,
        pitch: 54,
        bearing: -23,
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
        getTooltip: ({ object }) => {
          if (!object?.category) return null
          return {
            text:
              object.count > 1
                ? object.count + ' reports · Zoom in'
                : [
                    object.id + '  ·  ' + object.category,
                    object.place + '  ·  ' + object.status,
                    object.sample ? 'SAMPLE' : 'Citizen report',
                  ].join('\n'),
            style: {
              backgroundColor: '#0b1c2ff5',
              color: '#eefaff',
              padding: '12px 16px',
              borderRadius: '12px',
              fontSize: '13px',
              boxShadow: '0 8px 28px #0005',
            },
          }
        },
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
        if (!deck.pickObject({ x: e.point.x, y: e.point.y, radius: 6 }))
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
      zoom: 14.8,
      duration: 1250,
      padding: {
        left: innerWidth > 820 ? 330 : 0,
        bottom: innerWidth > 820 ? 0 : 170,
        top: 0,
        right: 0,
      },
    })
  }, [p.focus])
  useEffect(() => {
    if (p.route.length)
      map.current?.fitBounds(
        new maplibregl.LngLatBounds(p.route[0], p.route.at(-1)!),
        { padding: 70, maxZoom: 15 },
      )
  }, [p.route])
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
          new TripsLayer<Incident>({
            id: 'traffic',
            data: rows,
            getPath: segments,
            getTimestamps: () => [0, 50, 100],
            currentTime: tick,
            trailLength: 38,
            getColor: [31, 211, 255],
            widthMinPixels: 6,
          }),
        new PathLayer<Point[]>({
          id: 'route',
          data: p.route.length ? [p.route] : [],
          getPath: (x) => x,
          getWidth: 7,
          widthUnits: 'pixels',
          getColor: [134, 119, 255],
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
        on('Incidents') &&
          new ScatterplotLayer<(typeof pins)[number]>({
            id: 'glow',
            data: pins,
            getPosition: point,
            radiusUnits: 'pixels',
            getRadius: 20,
            getFillColor: (r) => [...rgb(r), 55],
          }),
        on('Incidents') &&
          new ScatterplotLayer<(typeof pins)[number]>({
            id: 'pins',
            data: pins,
            updateTriggers: { getPosition: [on('3D columns')] },
            getPosition: (r) => [
              r.lng,
              r.lat,
              on('3D columns') ? (color(r) === 0 ? 99 : 44) : 0,
            ],
            billboard: true,
            radiusUnits: 'pixels',
            getRadius: (r) => (r.count > 1 ? 16 : 11),
            getFillColor: rgb,
            stroked: true,
            getLineColor: [255, 255, 255],
            lineWidthMinPixels: 1.6,
            pickable: true,
            onClick: ({ object: r }) => {
              if (r)
                r.count > 1
                  ? map.current?.easeTo({ center: point(r), zoom: zoom + 2 })
                  : p.choose(r.id)
            },
          }),
        on('Incidents') &&
          new TextLayer<(typeof pins)[number]>({
            id: 'numbers',
            updateTriggers: { getPosition: [on('3D columns')] },
            characterSet: 'auto',
            data: pins,
            getPosition: (r) => [
              r.lng,
              r.lat,
              on('3D columns') ? (color(r) === 0 ? 99 : 44) : 0,
            ],
            getText: (r) =>
              r.count > 1 ? String(r.count) : ['!', '•', '✓', '?'][color(r)],
            getSize: 15,
            fontWeight: 800,
            getColor: [11, 27, 45],
          }),
        new TextLayer<Incident>({
          id: 'alerts',
          characterSet: 'auto',
          data: pins,
          getPosition: point,
          getPixelOffset: [0, -29],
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
            ...(p.marker ? [p.marker] : []),
          ],
          getPosition: (x) => x,
          getText: (x) =>
            x === p.marker
              ? '◎ PIN'
              : facilities.includes(x)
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
                  () => m.flyTo({ center: p.focus, zoom: 14.8 }),
                  () => {
                    m.easeTo({ pitch: flat ? 54 : 0 })
                    setFlat(!flat)
                  },
                  p.toggle,
                  () => m.easeTo({ pitch: 68 }),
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
