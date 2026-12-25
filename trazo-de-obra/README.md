# Trazo de obra

Plantilla maestra para proyectos de arquitectura y obra. Cada semana se crea un proyecto, se sube su modelo y la app arma sola los planos, las especialidades y el 3D.

## Qué hace

- **Proyectos:** cada uno guarda aparte sus planos, tareas, materiales y fotos. Se borran y se recuperan.
- **Sube el modelo y listo:** lee el IFC que exporta Revit y arma los pisos, los cuartos, las redes por especialidad, el 3D y la portada. Si arquitectura y redes vienen en archivos separados, los une piso por piso. Una versión nueva del mismo archivo reemplaza a la anterior y conserva los cambios hechos en la app.
- **Planos con 3D en vivo:** se dibuja en planta (cuartos, muros, puertas, ventanas, muebles, tuberías y puntos) y el 3D cambia al instante.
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
