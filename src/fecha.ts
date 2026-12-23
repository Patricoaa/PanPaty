/** Fecha de hoy en este aparato, como "2026-12-23". */
export const hoy = () => new Date().toLocaleDateString('sv-SE')

export function ayer() {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() - 1)
  return fecha.toLocaleDateString('sv-SE')
}

/** La hora actual en el día elegido, para ordenar bien lo anotado en un mismo día. */
export function conHoraActual(dia: string) {
  const [anio, mes, numero] = dia.split('-').map(Number)
  const fecha = new Date()
  fecha.setFullYear(anio, mes - 1, numero)
  return fecha.toISOString()
}
