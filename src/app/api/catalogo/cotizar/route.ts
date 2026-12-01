import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { calcularCotizacion, ParametrosCotizacion } from '@/lib/cotizador'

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

export const dynamic = 'force-dynamic'

/**
 * GET /api/catalogo/cotizar
 * Devuelve información del algoritmo de cotización y los valores base.
 */
export async function GET() {
  return NextResponse.json({
    success: true,
    descripcion: 'API de Cotización y Cálculo de Precios 3D',
    parametrosDefault: {
      costoKiloFilamento: 80.0, // S/ 80 por kg (S/ 0.08 por gramo)
      costoHoraMaquina: 1.5,   // S/ 1.50 por hora
      costoPorPlaca: 0.6,      // S/ 0.60 por placa
      costoEmpaqueFijo: 0.5,   // S/ 0.50
      margenMayorista: 0.45,   // 45%
      margenMinorista: 0.58    // 58%
    }
  })
}

/**
 * POST /api/catalogo/cotizar
 * Permite:
 * 1. Calcular costos y precios de un modelo en base a métricas de laminación.
 * 2. Actualizar un producto específico en la base de datos si se provee `productoId`.
 * 3. Ejecutar recalculo masivo de los modelos cotizados vía CLI (`action: 'recalcular_modelos_cli'`).
 */
export async function POST(req: Request) {
  try {
    let body: any
    try {
      body = await req.json()
    } catch {
      return NextResponse.json(
        { success: false, error: 'El cuerpo de la petición debe ser un JSON válido.' },
        { status: 400 }
      )
    }

    // Acción especial: Recalcular todos los modelos cotizados vía CLI
    if (body.action === 'recalcular_modelos_cli') {
      const modelosCliConfig = [
        {
          // Oreo Cable Winder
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
          costoEmpaqueFijo: 0.0, // Incluido en 1.20 de manipulación
          costoHardwareExtra: 0,
          margenMayorista: 0.45,
          margenMinorista: 0.58,
          // Forzar precios exactos según especificación de taller si se desea
          overrideCostoBase: 8.28,
          overridePrecioMayor: 15.00,
          overridePrecioMenor: 20.00
        },
        {
          // Biscuit Cable Organizer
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
          costoHardwareExtra: 0,
          overrideCostoBase: 5.50,
          overridePrecioMayor: 12.00,
          overridePrecioMenor: 18.00
        },
        {
          // Cup Holder Trashcan
          matchUrl: '2804228',
          nombreModelo: 'Tacho para Auto Portavasos (162g PETG - 3h 30m - 2 Placas)',
          lineaCategoria: 'Autos & Accesorios',
          descripcionWeb: 'Mini papelera para portavasos del auto fabricada en PETG técnico (soporta >75°C en cabina). Tapa basculante con contrapeso antigolpeteo (rattle-free) y cierre por gravedad. 162g de material total.',
          pesoGramos: 162,
          tiempoHoras: 3,
          tiempoMinutos: 30,
          numPlacas: 2,
          costoKiloFilamento: 85.0, // PETG
          costoHoraMaquina: 1.5,
          costoPorPlaca: 1.5,      // Acabado y balance de tapa
          costoEmpaqueFijo: 2.0,    // Caja o bolsa protectora con fuelle
          costoHardwareExtra: 0,
          overrideCostoBase: 24.00,
          overridePrecioMayor: 48.00,
          overridePrecioMenor: 65.00
        },
        {
          // TissueRise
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
          costoEmpaqueFijo: 5.0, // Caja grande con protecciones
          costoHardwareExtra: 6.0, // 8 imanes neodimio
          overrideCostoBase: 68.00,
          overridePrecioMayor: 120.00,
          overridePrecioMenor: 160.00
        }
      ]

      const actualizados = []

      for (const config of modelosCliConfig) {
        // Asegurar que exista la categoría si cambió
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

        // Buscar producto por enlace o por nombre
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
            precioMenorNuevo: Number(updated.precioMenor),
            cotizacionDetalle: cotizacion
          })
        }
      }

      safeRevalidate()

      return NextResponse.json({
        success: true,
        mensaje: 'Modelos de agy CLI recalculados y actualizados exitosamente con la nueva lógica.',
        totalActualizados: actualizados.length,
        actualizados
      })
    }

    // Modo cotización individual
    const params: ParametrosCotizacion = {
      pesoGramos: Number(body.pesoGramos) || 0,
      tiempoHoras: Number(body.tiempoHoras) || 0,
      tiempoMinutos: Number(body.tiempoMinutos) || 0,
      numPlacas: Number(body.numPlacas) || 1,
      costoKiloFilamento: body.costoKiloFilamento !== undefined ? Number(body.costoKiloFilamento) : undefined,
      costoHoraMaquina: body.costoHoraMaquina !== undefined ? Number(body.costoHoraMaquina) : undefined,
      costoPorPlaca: body.costoPorPlaca !== undefined ? Number(body.costoPorPlaca) : undefined,
      costoEmpaqueFijo: body.costoEmpaqueFijo !== undefined ? Number(body.costoEmpaqueFijo) : undefined,
      costoHardwareExtra: body.costoHardwareExtra !== undefined ? Number(body.costoHardwareExtra) : undefined,
      margenMayorista: body.margenMayorista !== undefined ? Number(body.margenMayorista) : undefined,
      margenMinorista: body.margenMinorista !== undefined ? Number(body.margenMinorista) : undefined
    }

    const resultado = calcularCotizacion(params)

    // Si además se envía productoId, actualizar en la base de datos
    if (body.productoId) {
      const existing = await prisma.producto.findUnique({
        where: { id: String(body.productoId) }
      })

      if (!existing) {
        return NextResponse.json(
          { success: false, error: 'Producto no encontrado' },
          { status: 404 }
        )
      }

      const updated = await prisma.producto.update({
        where: { id: existing.id },
        data: {
          costoBase: resultado.costoBaseTotal,
          precioMayor: resultado.precioMayor,
          precioMenor: resultado.precioMenor,
          ...(body.nombreModelo ? { nombreModelo: String(body.nombreModelo).trim() } : {}),
          ...(body.lineaCategoria ? { lineaCategoria: String(body.lineaCategoria).trim() } : {})
        }
      })

      safeRevalidate()

      return NextResponse.json({
        success: true,
        resultado,
        productoActualizado: {
          id: updated.id,
          nombreModelo: updated.nombreModelo,
          lineaCategoria: updated.lineaCategoria,
          costoBase: Number(updated.costoBase),
          precioMayor: Number(updated.precioMayor),
          precioMenor: Number(updated.precioMenor)
        }
      })
    }

    return NextResponse.json({
      success: true,
      resultado
    })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
