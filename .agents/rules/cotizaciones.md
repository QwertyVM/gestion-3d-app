---
trigger: always_on
---

Al cotizar o registrar productos en el catálogo:
1. SIEMPRE cotizar en base a la realidad técnica de laminación (perfil real .3mf / slicer), jamás en base a títulos comerciales o estimados teóricos mínimos.
2. Contemplar el despiece completo en placas independientes, tiempos acumulados de impresión y gramos reales (con brims, paredes de resistencia y purga).
3. Incluir costos de manipulación por placa, ensamble, hardware extra (imanes, tornillería) y empaque.
4. Utilizar siempre el servicio y API del backend (`/api/catalogo/cotizar` / `@/lib/cotizador`).
