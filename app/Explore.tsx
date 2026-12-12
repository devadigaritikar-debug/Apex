import { useState } from 'react'
import {
  BusFront,
  Hospital,
  Landmark,
  GraduationCap,
  Ambulance,
  MapPin,
} from 'lucide-react'
import places from '../lib/places.json'
import { impact, Point } from '../lib/geo'
import { Row } from '../lib/ui'
export default function Explore({
  rows,
  show,
  service,
  toggle,
}: {
  rows: Row[]
  show: (path: Point[], name: string, alarm: boolean) => void
  service: boolean
  toggle: () => void
}) {
  const [dest, set] = useState(1),
    place = places[dest]
  return (
    <>
      <small>MOODBIDRI · FROM THE BUS STAND</small>
      <div className="grid2">
        {places.map((p, i) => {
          const Icon = [
            BusFront,
            Landmark,
            Landmark,
            Hospital,
            Hospital,
            Landmark,
            GraduationCap,
          ][i]
          return (
            <button
              key={p.name}
              className={dest === i ? 'chosen' : 'card'}
              onClick={() => set(i)}
            >
              <Icon size={17} />
              {p.name}
            </button>
          )
        })}
        <button
          className={service ? 'chosen' : 'card'}
          aria-pressed={service}
          onClick={toggle}
        >
          Service roads {service ? 'on' : 'off'}
        </button>
      </div>
      <button onClick={() => show([[place.x, place.y]], place.name, false)}>
        <MapPin size={17} />
        Locate {place.name}
      </button>
      {place.routes.map((r, i) => {
        const stats = impact(r.path as Point[], rows)
        return (
          <div className="card stack" key={i}>
            <div className="split">
              <b>
                {place.routes.length === 1
                  ? 'Mapped drive'
                  : i
                    ? 'Via waypoint'
                    : 'Shortest shown'}
              </b>
              <b>
                {r.meters} m · ~{r.minutes} min
              </b>
            </div>
            <small>
              {stats.hits.length} open reports within 160 m · includes samples
            </small>
            <button
              className="primary"
              onClick={() => show(r.path as Point[], place.name, false)}
            >
              Show route
            </button>
          </div>
        )
      })}
      <small>
        Cached OSRM estimates to the nearest mapped road. Access, traffic and
        closures are unverified. Teal dashed lines show service roads where
        mapped, including private access.
      </small>
      <hr />
      <h3>Ambulance corridor demo</h3>
      <p>
        Simulate a passing ambulance from the bus stand to CHC Moodbidri. Plays
        a short chime on this device only. No dispatch, traffic control or real
        emergency guidance.
      </p>
      <button
        className="drill"
        onClick={() =>
          show(places[3].routes[0].path as Point[], places[3].name, true)
        }
      >
        <Ambulance />
        Run 20-second simulation
      </button>
    </>
  )
}
