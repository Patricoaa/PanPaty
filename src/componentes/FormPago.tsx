import { type FormEvent, useState } from 'react'
import { conHoraActual, hoy } from '../fecha'
import { escribirPesos, leerPesos, mostrarPesos } from '../formato'
import { supabase } from '../supabase'
import type { Cliente } from '../useClientes'
import type { Medio } from '../ventas'
import { CampoFecha } from './CampoFecha'
import { CampoPesos } from './CampoPesos'
import { BotonesVentana } from './Confirmar'
import { ElegirMedio } from './ElegirMedio'
import { MensajeError } from './Mensajes'
import { Ventana } from './Ventana'

interface Props {
  cliente: Cliente
  cerrar: () => void
  alGuardar: () => void
}

export function FormPago({ cliente, cerrar, alGuardar }: Props) {
  // Se mantiene al reintentar, para que el pago no quede dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [monto, setMonto] = useState(() => escribirPesos(cliente.deuda))
  const [medio, setMedio] = useState<Medio>('efectivo')
  const [fecha, setFecha] = useState(hoy)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const pesos = leerPesos(monto)
  const queda = cliente.deuda - (pesos ?? 0)

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!pesos) return setError('Escribe cuánto pagó, en pesos y sin decimales.')
    if (queda < 0) return setError(`No puede ser más de lo que debe: ${mostrarPesos(cliente.deuda)}.`)
    if (!fecha || fecha > hoy()) return setError('Elige una fecha que no sea futura.')

    setError('')
    setGuardando(true)
    const { error } = await supabase.rpc('registrar_pago', {
      p_id: id,
      p_fecha: conHoraActual(fecha),
      p_cliente_id: cliente.id,
      p_monto: pesos,
      p_medio: medio,
    })
    setGuardando(false)
    if (!error) return alGuardar()
    setError(
      error.code === 'PT409'
        ? 'La deuda cambió y ahora es menor que ese pago. Toca Cancelar y abre de nuevo al cliente.'
        : 'No se pudo guardar el pago. Revisa si tienes internet e intenta de nuevo.',
    )
  }

  return (
    <Ventana titulo={`Pago de ${cliente.nombre}`} cerrar={cerrar}>
      <form onSubmit={guardar} onChange={() => setError('')}>
        <CampoPesos etiqueta="Cuánto pagó" valor={monto} cambiar={setMonto} />
        <ElegirMedio valor={medio} elegir={setMedio} />
        <CampoFecha valor={fecha} cambiar={setFecha} />
        {pesos !== null && queda >= 0 && (
          <p className="resultado">
            {queda === 0 ? 'Queda sin deuda.' : `Quedará debiendo ${mostrarPesos(queda)}.`}
          </p>
        )}
        {error && <MensajeError>{error}</MensajeError>}
        <BotonesVentana guardando={guardando} texto="Guardar pago" cerrar={cerrar} />
      </form>
    </Ventana>
  )
}
