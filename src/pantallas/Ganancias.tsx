import { useEffect, useState } from 'react'
import { Opciones } from '../componentes/Elegir'
import { Cargando, ErrorCarga, MensajeError } from '../componentes/Mensajes'
import { Volver } from '../componentes/Volver'
import { hoy } from '../fecha'
import { mostrarPesos } from '../formato'
import { moverMes, nombreMes, periodoAnio, periodoDias, periodoMes } from '../periodo'
import { supabase } from '../supabase'

interface Reporte {
  ventas: number
  vendido: number
  por_cobrar: number
  costo: number
  sin_costo: string[]
  compras: number
  comprado: number
  perdido: number
  perdido_sin_costo: string[]
}

type Tipo = 'mes' | 'anio' | 'dias'

const TIPOS = [
  ['mes', 'Mes'],
  ['anio', 'Año'],
  ['dias', 'Entre dos fechas'],
] as const

export function Ganancias() {
  const [tipo, setTipo] = useState<Tipo>('mes')
  const [mes, setMes] = useState(() => hoy().slice(0, 7))
  const [anio, setAnio] = useState(() => new Date().getFullYear())
  const [primero, setPrimero] = useState(() => `${hoy().slice(0, 7)}-01`)
  const [ultimo, setUltimo] = useState(hoy)

  const periodo =
    tipo === 'mes' ? periodoMes(mes) : tipo === 'anio' ? periodoAnio(anio) : periodoDias(primero, ultimo)
  const { reporte, error } = useReporte(periodo?.desde, periodo?.hasta)

  return (
    <>
      <title>Ganancias | PanPaty</title>
      <Volver a="/inicio">Volver al inicio</Volver>
      <h1>Ganancias</h1>
      <p className="descripcion">Lo que vendiste menos lo que costaron sus insumos.</p>

      <div className="periodo">
        <Opciones etiqueta="¿De cuándo?" opciones={TIPOS} valor={tipo} elegir={setTipo} />
        {tipo === 'mes' && (
          <Pasos
            texto={nombreMes(mes)}
            unidad="Mes"
            anterior={() => setMes(moverMes(mes, -1))}
            siguiente={mes < hoy().slice(0, 7) ? () => setMes(moverMes(mes, 1)) : undefined}
          />
        )}
        {tipo === 'anio' && (
          <Pasos
            texto={`Año ${anio}`}
            unidad="Año"
            anterior={() => setAnio(anio - 1)}
            siguiente={anio < new Date().getFullYear() ? () => setAnio(anio + 1) : undefined}
          />
        )}
        {tipo === 'dias' && (
          <>
            <label>
              Desde el día
              <input type="date" max={hoy()} value={primero} onChange={(e) => setPrimero(e.target.value)} />
            </label>
            <label>
              Hasta el día
              <input type="date" max={hoy()} value={ultimo} onChange={(e) => setUltimo(e.target.value)} />
            </label>
          </>
        )}
      </div>

      {!periodo && (
        <MensajeError>
          {primero && ultimo
            ? 'El primer día está después del último. Cambia uno de los dos.'
            : 'Elige los dos días para ver la ganancia.'}
        </MensajeError>
      )}
      {error && <ErrorCarga>No se pudo calcular la ganancia.</ErrorCarga>}
      {periodo && !reporte && !error && <Cargando />}
      {periodo && reporte && (
        <>
          <Resultado {...reporte} />
          <Aparte {...reporte} />
          <h2>Qué cuenta la ganancia</h2>
          <p className="explicacion">
            Suma todo lo que vendiste, aunque todavía no te lo paguen. Le resta la harina y los demás
            insumos que llevaba lo vendido.
          </p>
          <p className="explicacion">
            <strong>No resta</strong> el gas, la luz, el arriendo ni tu trabajo, porque no se anotan
            en la app.
          </p>
        </>
      )}
    </>
  )
}

interface PropsPasos {
  texto: string
  unidad: string
  anterior: () => void
  /** Sin esto, ya se está en el período actual. */
  siguiente?: () => void
}

function Pasos({ texto, unidad, anterior, siguiente }: PropsPasos) {
  return (
    <div className="pasos">
      <strong aria-live="polite">{texto}</strong>
      <button className="secundario" onClick={anterior}>
        {unidad} anterior
      </button>
      <button className="secundario" onClick={siguiente} disabled={!siguiente}>
        {unidad} siguiente
      </button>
    </div>
  )
}

function Resultado({ ventas, vendido, por_cobrar, costo, sin_costo }: Reporte) {
  if (ventas === 0) return <p className="vacio">No hay ventas anotadas en estas fechas.</p>
  const ganancia = vendido - costo
  return (
    <>
      <ul className="lista">
        <li className="fila">
          <span>
            Vendiste
            <small>{ventas === 1 ? '1 venta' : `${ventas.toLocaleString('es-CL')} ventas`}</small>
            {por_cobrar > 0 && (
              <small className="aviso">Todavía te deben {mostrarPesos(por_cobrar)} de esto</small>
            )}
          </span>
          <span className="cifra">{mostrarPesos(vendido)}</span>
        </li>
        <li className="fila">
          <span>
            Costaron los insumos
            <small>Solo los de lo que vendiste</small>
          </span>
          <span className="cifra">{mostrarPesos(costo)}</span>
        </li>
      </ul>
      <p className="total">
        {ganancia < 0 ? 'Perdiste' : 'Ganaste'} <strong>{mostrarPesos(Math.abs(ganancia))}</strong>
      </p>
      {sin_costo.length > 0 && (
        <p className="aviso sin-costo">
          La ganancia real es menor: falta saber cuánto cuesta hacer {sin_costo.join(', ')}. Anota la
          compra de sus insumos.
        </p>
      )}
    </>
  )
}

/** Lo que también pasó en esas fechas y no entra en la ganancia. */
function Aparte({ compras, comprado, perdido, perdido_sin_costo }: Reporte) {
  return (
    <>
      <h2>Compras y mermas</h2>
      <p className="explicacion">Van aparte: no cambian la ganancia.</p>
      <ul className="lista">
        <li className="fila">
          <span>
            Compraste
            <small>{compras === 1 ? '1 compra' : `${compras.toLocaleString('es-CL')} compras`}</small>
          </span>
          <span className="cifra">{mostrarPesos(comprado)}</span>
        </li>
        <li className="fila">
          <span>
            Se perdió
            <small>Mermas y horneados que no salieron</small>
          </span>
          <span className="cifra">{mostrarPesos(perdido)}</span>
        </li>
      </ul>
      {perdido_sin_costo.length > 0 && (
        <p className="aviso sin-costo">
          Se perdió más que eso: falta saber cuánto cuesta {perdido_sin_costo.join(', ')}.
        </p>
      )}
    </>
  )
}

/** Pide el reporte de ese período. `undefined` mientras se carga. */
function useReporte(desde?: string, hasta?: string) {
  const [reporte, setReporte] = useState<Reporte>()
  const [error, setError] = useState(false)

  useEffect(() => {
    setReporte(undefined)
    setError(false)
    if (!desde || !hasta) return
    // Si se cambia de mes antes de que llegue la respuesta, la vieja no se muestra.
    let vigente = true
    async function cargar() {
      const { data, error } = await supabase
        .rpc('reporte_ganancias', { p_desde: desde, p_hasta: hasta })
        .single<Reporte>()
      if (!vigente) return
      if (error) setError(true)
      else setReporte(data)
    }
    cargar()
    return () => {
      vigente = false
    }
  }, [desde, hasta])

  return { reporte, error }
}
