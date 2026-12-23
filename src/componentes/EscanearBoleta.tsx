import { type ChangeEvent, useRef, useState } from 'react'
import { type Boleta, leerBoleta } from '../boleta'
import { Icono } from './Icono'
import { MensajeError } from './Mensajes'

interface Props {
  /** Ya se leyó una: la nueva foto la reemplaza. */
  leida: boolean
  alLeer: (boleta: Boleta) => void
}

/** Saca o elige la foto de una boleta y la lee. */
export function EscanearBoleta({ leida, alLeer }: Props) {
  // Van aparte porque en Android un solo botón no siempre ofrece la cámara.
  const camara = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const [leyendo, setLeyendo] = useState(false)
  const [error, setError] = useState('')

  async function leer({ target }: ChangeEvent<HTMLInputElement>) {
    const archivo = target.files?.[0]
    if (!archivo) return
    setError('')
    setLeyendo(true)
    const { boleta, error } = await leerBoleta(archivo)
    // Permite elegir la misma foto otra vez.
    target.value = ''
    setLeyendo(false)
    if (boleta) alLeer(boleta)
    else setError(error)
  }

  const foto = { type: 'file', accept: 'image/*', hidden: true, onChange: leer } as const
  return (
    <section className="escanear">
      <input ref={camara} capture="environment" {...foto} />
      <input ref={galeria} {...foto} />
      <button
        type="button"
        className={leida ? 'secundario' : undefined}
        disabled={leyendo}
        onClick={() => camara.current?.click()}
      >
        <Icono nombre="camara" />
        {leida ? 'Sacar la foto de nuevo' : 'Sacar foto a la boleta'}
      </button>
      <button
        type="button"
        className="enlace"
        disabled={leyendo}
        onClick={() => galeria.current?.click()}
      >
        Elegir una foto guardada
      </button>
      <p role="status">{leyendo && 'Leyendo la boleta… Puede tardar unos segundos.'}</p>
      {error && <MensajeError>{error}</MensajeError>}
    </section>
  )
}
