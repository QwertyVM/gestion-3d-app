export type EstadoFinDeMes = 'CUBIERTO' | 'AJUSTADO' | 'DEFICIT'

export interface DesgloseCompromisoPendiente {
  id: string
  concepto: string
  monto: number
  vencimiento?: string
}

export interface ProyeccionTesoreria {
  // 1. Realidad a día de HOY (dinero físico real: cobrado - pagado)
  saldoHoy: number
  totalIngresosCobrados: number
  totalEgresosPagados: number
  cuentasPorCobrar: number

  // 2. Compromisos pendientes por pagar a fin de mes (aún no desembolsados)
  pendienteFinDeMes: number
  pagadoCompromisosMes: number
  compromisosPendientesCount: number
  compromisosPagadosCount: number
  fechaCorteFinDeMes: string
  mesPeriodo: string
  desglosePendiente: DesgloseCompromisoPendiente[]
  desgloseTexto: string

  // 3. Realidad proyectada a FIN DE MES (después de pagar los compromisos pendientes)
  saldoProyectadoFinDeMes: number
  gastoLibreHoy: number
  deficitFinDeMes: number
  estadoFinDeMes: EstadoFinDeMes

  // 4. Escenario incluyendo cuentas por cobrar pendientes
  saldoProyectadoConPorCobrar: number
  faltanteConPorCobrar: number
  porcentajeCoberturaHoy: number
}

export interface PartidaBlindadaCalculoInput {
  id: string
  concepto: string
  presupuesto: number
  pagado: boolean
  montoPendiente?: number
  vencimiento?: string
}

export interface CalcularProyeccionTesoreriaInput {
  totalIngresosCobrados: number
  totalEgresosPagados: number
  cuentasPorCobrar: number
  partidasBlindadas: PartidaBlindadaCalculoInput[]
  fechaCorteFinDeMes: string
  mesPeriodo: string
}

const round2 = (value: number): number => Number((Number.isFinite(value) ? value : 0).toFixed(2))
const round1 = (value: number): number => Number((Number.isFinite(value) ? value : 0).toFixed(1))

function formatCurrencyPEN(amount: number): string {
  return `S/ ${Math.abs(amount).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

/**
 * Motor único de cálculo de tesorería (Realidad HOY vs. Realidad proyectada a FIN DE MES).
 * Toda la lógica financiera vive aquí en el backend para garantizar una sola fuente de verdad.
 */
export function calcularProyeccionTesoreria(
  input: CalcularProyeccionTesoreriaInput
): ProyeccionTesoreria {
  const totalIngresosCobrados = round2(input.totalIngresosCobrados)
  const totalEgresosPagados = round2(input.totalEgresosPagados)
  const cuentasPorCobrar = round2(Math.max(0, input.cuentasPorCobrar))

  // 1. Realidad HOY: dinero efectivamente disponible hoy (sin descontar pagos futuros)
  const saldoHoy = round2(totalIngresosCobrados - totalEgresosPagados)

  // 2. Compromisos pendientes por pagar antes de fin de mes
  const desglosePendiente: DesgloseCompromisoPendiente[] = []
  let pendienteFinDeMesRaw = 0
  let pagadoCompromisosMesRaw = 0
  let compromisosPagadosCount = 0

  for (const partida of input.partidasBlindadas) {
    const montoBase = Number(partida.presupuesto || 0)
    const pendiente = partida.pagado
      ? 0
      : Number(partida.montoPendiente ?? montoBase)

    if (partida.pagado) {
      pagadoCompromisosMesRaw += montoBase
      compromisosPagadosCount += 1
    } else if (pendiente > 0) {
      pendienteFinDeMesRaw += pendiente
      const conceptoDisplay =
        partida.id === 'gasto-cuota-prestamo' ||
        partida.concepto.toLowerCase().includes('cuota mensual de préstamo')
          ? 'Cuota BCP'
          : partida.concepto

      desglosePendiente.push({
        id: partida.id,
        concepto: conceptoDisplay,
        monto: round2(pendiente),
        vencimiento: partida.vencimiento
      })
    }
  }

  const pendienteFinDeMes = round2(pendienteFinDeMesRaw)
  const pagadoCompromisosMes = round2(pagadoCompromisosMesRaw)
  const compromisosPendientesCount = desglosePendiente.length

  const desgloseTexto =
    desglosePendiente.length === 0
      ? compromisosPagadosCount > 0
        ? `Compromisos de ${input.mesPeriodo} ya pagados`
        : 'Sin compromisos blindados pendientes'
      : `${desglosePendiente
          .map((item) => `${item.concepto} (${formatCurrencyPEN(item.monto)})`)
          .join(' + ')} por pagar`

  // 3. Realidad proyectada a FIN DE MES (puede ser negativa si falta liquidez)
  const saldoProyectadoFinDeMes = round2(saldoHoy - pendienteFinDeMes)
  const gastoLibreHoy = round2(Math.max(0, saldoProyectadoFinDeMes))
  const deficitFinDeMes = round2(Math.max(0, -saldoProyectadoFinDeMes))

  let estadoFinDeMes: EstadoFinDeMes = 'CUBIERTO'
  if (saldoProyectadoFinDeMes < 0) {
    estadoFinDeMes = 'DEFICIT'
  } else if (saldoProyectadoFinDeMes === 0 && pendienteFinDeMes > 0) {
    estadoFinDeMes = 'AJUSTADO'
  }

  // 4. Escenario incluyendo cuentas por cobrar vigentes
  const saldoProyectadoConPorCobrar = round2(
    saldoHoy + cuentasPorCobrar - pendienteFinDeMes
  )
  const faltanteConPorCobrar = round2(Math.max(0, -saldoProyectadoConPorCobrar))

  const porcentajeCoberturaHoy =
    pendienteFinDeMes <= 0
      ? 100
      : round1(Math.min(100, Math.max(0, (saldoHoy / pendienteFinDeMes) * 100)))

  return {
    saldoHoy,
    totalIngresosCobrados,
    totalEgresosPagados,
    cuentasPorCobrar,
    pendienteFinDeMes,
    pagadoCompromisosMes,
    compromisosPendientesCount,
    compromisosPagadosCount,
    fechaCorteFinDeMes: input.fechaCorteFinDeMes,
    mesPeriodo: input.mesPeriodo,
    desglosePendiente,
    desgloseTexto,
    saldoProyectadoFinDeMes,
    gastoLibreHoy,
    deficitFinDeMes,
    estadoFinDeMes,
    saldoProyectadoConPorCobrar,
    faltanteConPorCobrar,
    porcentajeCoberturaHoy
  }
}
