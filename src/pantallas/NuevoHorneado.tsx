import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { CostoReceta } from '../componentes/CostoReceta'
import { conHoraActual, hoy } from '../fecha'
import { escribirNumero, leerNumero, mostrarCantidad } from '../formato'
import { supabase } from '../supabase'
import { useInsumos } from '../useInsumos'
import { useRecetas } from '../useRecetas'

export function NuevoHorneado() {
  const { recetas, error: errorRecetas } = useRecetas()
  const { insumos, error: errorInsumos } = useInsumos()
  const navegar = useNavigate()
  // Se mantiene al reintentar, para que el horneado no quede dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [recetaId, setRecetaId] = useState('')
  const [tandas, setTandas] = useState('1')
  // Vacío mientras no se corrija lo que se espera según la receta.
  const [salieron, setSalieron] = useState<string>()
  const [fecha, setFecha] = useState(hoy)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Con una sola receta no hay nada que elegir.
  const receta = recetas?.length === 1 ? recetas[0] : recetas?.find((r) => r.id === recetaId)
  const veces = leerNumero(tandas)
  const esperadas = receta && veces ? Math.round(receta.rendimiento * veces * 100) / 100 : null
  const textoUnidades = salieron ?? (esperadas === null ? '' : escribirNumero(esperadas))
  const unidades = leerNumero(textoUnidades)

  const usados = (veces && receta?.receta_ingredientes.map(({ insumo_id, cantidad }) => ({
    insumo_id,
    cantidad: cantidad * veces,
  }))) || []
  const detalle = usados.flatMap(({ insumo_id, cantidad }) => {
    const insumo = insumos?.find((i) => i.id === insumo_id)
    return insumo ? [{ insumo, cantidad, falta: cantidad > insumo.stock }] : []
  })
  const falta = detalle.some((d) => d.falta)

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!receta) return setError('Elige la receta.')
    if (!veces) return setError('Escribe cuántas tandas hiciste, por ejemplo 1 o 0,5.')
    if (unidades === null) return setError('Escribe cuántas unidades salieron.')
    if (!fecha || fecha > hoy()) return setError('Elige una fecha que no sea futura.')

    setError('')
    setGuardando(true)
    const { error } = await supabase.rpc('registrar_horneado', {
      p_id: id,
      p_fecha: conHoraActual(fecha),
      p_receta_id: receta.id,
      p_tandas: veces,
      p_unidades: unidades,
    })
    setGuardando(false)
    // 23505: un intento anterior sí se guardó, aunque no llegó la respuesta.
    if (!error || error.code === '23505') navegar('/horneados', { replace: true })
    else setError('No se pudo guardar el horneado. Revisa tu conexión e intenta de nuevo.')
  }

  return (
    <>
      <title>Anotar horneado | PanPaty</title>
      <Link to="/horneados" className="volver">
        Volver a horneados
      </Link>
      <h1>Anotar horneado</h1>
      {(errorRecetas || errorInsumos) && (
        <p role="alert">No se pudieron cargar las recetas. Revisa tu conexión y recarga.</p>
      )}
      {recetas?.length === 0 && (
        <>
          <p>Primero crea la receta de lo que horneas.</p>
          <Link to="/recetas/nueva" className="boton">
            Nueva receta
          </Link>
        </>
      )}

      {insumos && recetas && recetas.length > 0 && (
        <form onSubmit={guardar}>
          <label>
            Receta
            <select value={receta?.id ?? ''} onChange={(e) => setRecetaId(e.target.value)}>
              <option value="" disabled>
                Elige una receta
              </option>
              {recetas.map(({ id, productos }) => (
                <option key={id} value={id}>
                  {productos.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cuántas tandas hiciste
            <input
              inputMode="decimal"
              autoComplete="off"
              value={tandas}
              onChange={(e) => setTandas(e.target.value)}
            />
          </label>
          <label>
            Cuántas unidades salieron de verdad
            <input
              inputMode="decimal"
              autoComplete="off"
              value={textoUnidades}
              onChange={(e) => setSalieron(e.target.value)}
            />
            {esperadas !== null && unidades !== esperadas && (
              <small>Según la receta serían {esperadas.toLocaleString('es-CL')}.</small>
            )}
          </label>
          <label>
            Fecha
            <input type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>

          {detalle.length > 0 && (
            <section>
              <h2>Se descontará</h2>
              <ul className="lista">
                {detalle.map(({ insumo, cantidad, falta }) => (
                  <li key={insumo.id} className="fila">
                    <span>
                      {insumo.nombre}
                      <small className={falta ? 'aviso' : undefined}>
                        {falta && 'No alcanza. '}Según la app hay{' '}
                        {mostrarCantidad(insumo.stock, insumo.unidad)}
                      </small>
                    </span>
                    <span className="cifra">{mostrarCantidad(cantidad, insumo.unidad)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {detalle.length > 0 && (
            <CostoReceta ingredientes={usados} insumos={insumos} unidades={unidades ?? 0} />
          )}
          {falta && (
            <p>
              Puedes guardar igual, y el insumo quedará bajo cero hasta que anotes la compra que
              falta o lo corrijas con un conteo.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={guardando}>
            {guardando ? 'Guardando…' : falta ? 'Guardar de todos modos' : 'Guardar horneado'}
          </button>
        </form>
      )}
    </>
  )
}
