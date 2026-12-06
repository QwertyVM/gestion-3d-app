import { NextRequest, NextResponse } from 'next/server'
import { getDatosPresupuestoTranquilidad } from '@/actions/presupuesto'
import { TipoNegocio } from '@/lib/business'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const negocioParam = searchParams.get('negocio')
    const negocio: TipoNegocio | undefined =
      negocioParam === '3D' || negocioParam === 'BG' ? negocioParam : undefined

    const datos = await getDatosPresupuestoTranquilidad(negocio)

    return NextResponse.json({
      success: true,
      tesoreria: datos.proyeccionTesoreria,
      prestamoInfo: datos.prestamoInfo,
      partidasPlan: datos.partidasPlan,
      partidasBlindadas: datos.partidasBlindadasResumen
    })
  } catch (error: any) {
    console.error('Error en API /api/finanzas/tesoreria:', error)
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Error al calcular proyección de tesorería'
      },
      { status: 500 }
    )
  }
}
