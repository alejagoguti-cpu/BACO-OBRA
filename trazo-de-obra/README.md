# Trazo de obra

Plantilla maestra para proyectos de arquitectura y obra. Cada semana se crea un proyecto, se sube su modelo y la app arma sola los planos, las especialidades y el 3D.

## Qué hace

- **Planos con 3D en vivo:** se dibuja en planta (cuartos, muros, puertas, ventanas, muebles) y el 3D cambia al instante.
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
