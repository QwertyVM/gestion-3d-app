import { Suspense } from 'react'
import { getProductos } from '@/actions/productos'
import { getCategorias } from '@/actions/categorias'
import { CatalogoClient } from '@/components/catalogo/CatalogoClient'

export const dynamic = 'force-dynamic'

export default async function CatalogoPage() {
  const [productos, categorias] = await Promise.all([
    getProductos(),
    getCategorias(),
  ])

  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground text-xs font-mono">Cargando catálogo...</div>}>
      <CatalogoClient productos={productos} categoriasIniciales={categorias} />
    </Suspense>
  )
}

