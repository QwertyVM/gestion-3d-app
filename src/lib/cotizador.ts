/**
 * Servicio de Cotización para Manufactura e Impresión 3D
 * Gestiona toda la lógica de costos de materia prima, horas máquina, postprocesado,
 * márgenes de mayoreo y retail.
 */

export interface ParametrosCotizacion {
  pesoGramos: number
  tiempoHoras?: number
  tiempoMinutos?: number
  numPlacas?: number
  costoKiloFilamento?: number    // Por defecto S/ 80.00 (S/ 0.08 / gramo)
  costoHoraMaquina?: number      // Por defecto S/ 1.50 / hora (electricidad + desgaste)
  costoPorPlaca?: number         // Por defecto S/ 0.60 / placa (preparación y despegue de cama)
  costoEmpaqueFijo?: number      // Por defecto S/ 0.50 (bolsa / caja / etiquetas)
  costoHardwareExtra?: number    // Tornillería, imanes, adhesivos, etc.
  margenMayorista?: number       // Por defecto 0.45 (45% margen bruto objetivo)
  margenMinorista?: number       // Por defecto 0.58 (58% margen bruto objetivo)
}

export interface ResultadoCotizacion {
  costoMaterial: number
  costoMaquina: number
  costoManipulacionEmpaque: number
  costoHardware: number
  costoBaseTotal: number
  precioMayor: number
  precioMenor: number
  margenMayoristaReal: number
  margenMinoristaReal: number
}

/**
 * Redondea precios comerciales a números enteros atractivos o psicológicos.
 */
export function redondearPrecioComercial(precio: number): number {
  if (precio <= 10) {
    return Math.round(precio * 2) / 2 // A múltiplos de 0.50
  }
  if (precio <= 30) {
    return Math.round(precio) // Entero más cercano
  }
  // Para precios mayores, redondea al múltiplo de 5 más cercano
  return Math.round(precio / 5) * 5
}

/**
 * Calcula la estructura completa de costos y precios sugeridos.
 */
export function calcularCotizacion(params: ParametrosCotizacion): ResultadoCotizacion {
  const {
    pesoGramos,
    tiempoHoras = 0,
    tiempoMinutos = 0,
    numPlacas = 1,
    costoKiloFilamento = 80.0,
    costoHoraMaquina = 1.5,
    costoPorPlaca = 0.6,
    costoEmpaqueFijo = 0.5,
    costoHardwareExtra = 0,
    margenMayorista = 0.45,
    margenMinorista = 0.58
  } = params

  const horasTotales = tiempoHoras + tiempoMinutos / 60
  const costoGramo = costoKiloFilamento / 1000

  // 1. Costo de filamento
  const costoMaterial = Number((pesoGramos * costoGramo).toFixed(2))

  // 2. Costo de máquina y energía
  const costoMaquina = Number((horasTotales * costoHoraMaquina).toFixed(2))

  // 3. Manipulación por placas y empaque
  const costoManipulacionEmpaque = Number(
    ((numPlacas * costoPorPlaca) + costoEmpaqueFijo).toFixed(2)
  )

  // 4. Hardware adicional
  const costoHardware = Number(costoHardwareExtra.toFixed(2))

  // 5. Costo Base Total (COGS)
  const costoBaseTotal = Number(
    (costoMaterial + costoMaquina + costoManipulacionEmpaque + costoHardware).toFixed(2)
  )

  // 6. Precios según márgenes
  // Margen = (Precio - Costo) / Precio => Precio = Costo / (1 - Margen)
  const precioMayorCalculado = costoBaseTotal / Math.max(0.1, 1 - margenMayorista)
  const precioMenorCalculado = costoBaseTotal / Math.max(0.1, 1 - margenMinorista)

  const precioMayor = redondearPrecioComercial(precioMayorCalculado)
  const precioMenor = redondearPrecioComercial(precioMenorCalculado)

  const margenMayoristaReal = precioMayor > 0 ? Number((((precioMayor - costoBaseTotal) / precioMayor) * 100).toFixed(1)) : 0
  const margenMinoristaReal = precioMenor > 0 ? Number((((precioMenor - costoBaseTotal) / precioMenor) * 100).toFixed(1)) : 0

  return {
    costoMaterial,
    costoMaquina,
    costoManipulacionEmpaque,
    costoHardware,
    costoBaseTotal,
    precioMayor,
    precioMenor,
    margenMayoristaReal,
    margenMinoristaReal
  }
}
