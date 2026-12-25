# Trazo de obra

Plantilla maestra para proyectos de arquitectura y obra. Cada semana se crea un proyecto, se sube su modelo y la app arma sola los planos, las especialidades y el 3D.

## Qué hace

- **Proyectos:** cada uno guarda aparte sus planos, tareas, materiales y fotos. Se borran y se recuperan.
- **Sube el archivo y listo.** La app reconoce lo que le llega y arma el proyecto sola:
  - **Revit (IFC):** pisos, cuartos, redes por especialidad, 3D y portada. Si arquitectura y redes vienen en archivos separados, los une piso por piso, aunque uno salga en coordenadas compartidas y el otro en el origen interno.
  - **Revit directo (.rvt), en prueba:** abre el archivo sin exportarlo antes, con un lector libre que no es de Autodesk. El tope es 400 MB en un computador y 50 MB en un celular; uno muy pesado puede no caber en la memoria del navegador, y entonces la app explica cómo sacarlo en IFC. Lo probé con tres modelos de muestra: Revit 2023 (1 MB), 2024 (34 MB) y 2026 (67 MB); los dos grandes tardan unos 20 segundos. Frente a la exportación oficial de Revit, la casa de 2026 salió con los mismos muros, puertas, ventanas y cuartos, y con 1,3 % de diferencia en metros de muro. Lo que falla son algunas familias (muebles, sanitarios y ciertas puertas), que llegan como una caja; las puertas se acomodan solas en el vano de su muro. La versión 2025 está sin probar. Si algo llega incompleto, el IFC del mismo modelo lo reemplaza.
  - **AutoCAD (DXF):** separa las plantas que vienen en la misma hoja, saca muros, puertas, ventanas, ventanales, columnas, muebles, cotas, redes y nombres de cuartos, y levanta el edificio en 3D. Descubre la unidad aunque el archivo la diga mal; si no está claro, pregunta la medida.
  - **PDF e imágenes:** cada hoja queda como lámina, con su código, nombre, escala y especialidad. Se puede dibujar encima a escala.
  - Una versión nueva del mismo archivo ("Casa v2", "Casa rev B") reemplaza a la anterior: cada plano cae sobre el que ya estaba, aunque venga corrido, girado, a otra altura o con otro título, y conserva los cambios hechos en la app. Si un cambio quedó sobre un muro que ya no viene, lo avisa.
- **Planos con 3D en vivo:** se dibuja en planta (cuartos, muros, puertas, ventanas, muebles, tuberías y puntos) y el 3D cambia al instante. Lo que viene del archivo se edita igual que lo dibujado.
- **Descargas:** planos en PDF a escala con rótulo, imagen, y cantidades en Excel.
- **Tareas y fechas:** actividades, avance y cronograma.
- **Inventario:** materiales, entradas y salidas.
- **Historial y fotos** de la obra.

## Carpetas

- `app/`: la página completa. Corre en claude.ai, con su base de datos y sus fotos guardadas ahí.
- `preparacion/`: cómo se convirtió el modelo del hotel que viene de muestra. La app no lo necesita para funcionar.
- `pruebas/`: recorridos automáticos en computador y celular.
- `LICENCIAS.md`: librerías libres que usa.

## Verla en tu computador

Así se abre sin guardar datos:

```bash
npx serve trazo-de-obra/app
```
