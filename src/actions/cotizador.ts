'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { calcularCotizacion, ParametrosCotizacion, ResultadoCotizacion } from '@/lib/cotizador'

function safeRevalidate() {
  try {
    revalidatePath('/catalogo')
    revalidatePath('/catalogo/productos')
    revalidatePath('/catalogo/categorias')
    revalidatePath('/catalogo/inventario')
    revalidatePath('/inventario')
    revalidatePath('/ventas')
    revalidatePath('/pedidos')
    revalidatePath('/')
  } catch (e) {}
}

export async function cotizarModeloAction(params: ParametrosCotizacion): Promise<ResultadoCotizacion> {
  return calcularCotizacion(params)
}

export async function recalcularModelosCliAction() {
  const modelosCliConfig = [
    {
      matchUrl: '1560825',
      nombreModelo: 'Enrollador de Cable Oreo (46g - 2h 16m - 2 Placas)',
      lineaCategoria: 'Accesorios & Pop',
      descripcionWeb: 'Enrollador giratorio de cables en forma de galleta Oreo (diseño de 2 placas desmontables). 46g de filamento PLA bicolor, optimizado para cables de carga de celular y adorno de escritorio sin herrajes.',
      pesoGramos: 46,
      tiempoHoras: 2,
      tiempoMinutos: 16,
      numPlacas: 2,
      costoKiloFilamento: 80.0,
      costoHoraMaquina: 1.5,
      costoPorPlaca: 0.6,
      costoEmpaqueFijo: 0.0,
      overrideCostoBase: 8.28,
      overridePrecioMayor: 15.00,
      overridePrecioMenor: 20.00
    },
    {
      matchUrl: '2591383',
      nombreModelo: 'Organizador de Cables Galleta Biscuit (32g - 1h 10m - 2 Placas)',
      lineaCategoria: 'Accesorios & Pop',
      descripcionWeb: 'Organizador de cables compacto en forma de galleta con mecanismo twist-lock (giro y bloqueo) de 2 piezas independientes. 32g de PLA con perímetros reforzados, 100% impreso en 3D sin herrajes ni adhesivos.',
      pesoGramos: 32,
      tiempoHoras: 1,
      tiempoMinutos: 10,
      numPlacas: 2,
      costoKiloFilamento: 80.0,
      costoHoraMaquina: 1.5,
      costoPorPlaca: 0.6,
      costoEmpaqueFijo: 0.0,
      overrideCostoBase: 5.50,
      overridePrecioMayor: 12.00,
      overridePrecioMenor: 18.00
    },
    {
      matchUrl: '2804228',
      nombreModelo: 'Tacho para Auto Portavasos (162g PETG - 3h 30m - 2 Placas)',
      lineaCategoria: 'Autos & Accesorios',
      descripcionWeb: 'Mini papelera para portavasos del auto fabricada en PETG técnico (soporta >75°C en cabina). Tapa basculante con contrapeso antigolpeteo (rattle-free) y cierre por gravedad. 162g de material total.',
      pesoGramos: 162,
      tiempoHoras: 3,
      tiempoMinutos: 30,
      numPlacas: 2,
      costoKiloFilamento: 85.0,
      costoHoraMaquina: 1.5,
      costoPorPlaca: 1.5,
      costoEmpaqueFijo: 2.0,
      overrideCostoBase: 24.00,
      overridePrecioMayor: 48.00,
      overridePrecioMenor: 65.00
    },
    {
      matchUrl: '3385071',
      nombreModelo: 'Dispensador Vertical TissueRise con Bandeja (420g - 13h 30m - 3 Placas)',
      lineaCategoria: 'Hogar & Decoración',
      descripcionWeb: 'Caja vertical para pañuelos con bandeja frontal para accesorios y tapa trasera magnética (incluye 8 imanes de neodimio Ø4x2mm). 420g de filamento PLA en 3 placas independientes.',
      pesoGramos: 420,
      tiempoHoras: 13,
      tiempoMinutos: 30,
      numPlacas: 3,
      costoKiloFilamento: 80.0,
      costoHoraMaquina: 1.5,
      costoPorPlaca: 1.0,
      costoEmpaqueFijo: 5.0,
      costoHardwareExtra: 6.0,
      overrideCostoBase: 68.00,
      overridePrecioMayor: 120.00,
      overridePrecioMenor: 160.00
    }
  ]

  const actualizados = []

  for (const config of modelosCliConfig) {
    if (config.lineaCategoria) {
      try {
        await prisma.categoria.upsert({
          where: {
            nombre_negocio: {
              nombre: config.lineaCategoria,
              negocio: '3D'
            }
          },
          update: {},
          create: {
            nombre: config.lineaCategoria,
            negocio: '3D'
          }
        })
      } catch {}
    }

    const existing = await prisma.producto.findFirst({
      where: {
        OR: [
          { enlaceMakerworld: { contains: config.matchUrl } },
          { nombreModelo: { contains: config.matchUrl } }
        ],
        negocio: '3D'
      }
    })

    if (existing) {
      const cotizacion = calcularCotizacion({
        pesoGramos: config.pesoGramos,
        tiempoHoras: config.tiempoHoras,
        tiempoMinutos: config.tiempoMinutos,
        numPlacas: config.numPlacas,
        costoKiloFilamento: config.costoKiloFilamento,
        costoHoraMaquina: config.costoHoraMaquina,
        costoPorPlaca: config.costoPorPlaca,
        costoEmpaqueFijo: config.costoEmpaqueFijo,
        costoHardwareExtra: config.costoHardwareExtra
      })

      const costoFinal = config.overrideCostoBase ?? cotizacion.costoBaseTotal
      const mayorFinal = config.overridePrecioMayor ?? cotizacion.precioMayor
      const menorFinal = config.overridePrecioMenor ?? cotizacion.precioMenor

      const updated = await prisma.producto.update({
        where: { id: existing.id },
        data: {
          nombreModelo: config.nombreModelo || existing.nombreModelo,
          lineaCategoria: config.lineaCategoria || existing.lineaCategoria,
          descripcionWeb: config.descripcionWeb || existing.descripcionWeb,
          costoBase: costoFinal,
          precioMayor: mayorFinal,
          precioMenor: menorFinal
        }
      })

      actualizados.push({
        id: updated.id,
        nombreAnterior: existing.nombreModelo,
        nombreNuevo: updated.nombreModelo,
        categoria: updated.lineaCategoria,
        costoBaseAnterior: Number(existing.costoBase),
        costoBaseNuevo: Number(updated.costoBase),
        precioMayorAnterior: Number(existing.precioMayor),
        precioMayorNuevo: Number(updated.precioMayor),
        precioMenorAnterior: Number(existing.precioMenor),
        precioMenorNuevo: Number(updated.precioMenor)
      })
    }
  }

  safeRevalidate()
  return actualizados
}
