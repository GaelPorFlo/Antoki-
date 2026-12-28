"""Antoki · genera datos/mapa-morelia.json, el mapa base simplificado de la app.

Toma calles, agua, parques y colonias de Overture Maps (datos abiertos, licencia ODbL),
se queda solo con lo que ayuda a ubicarse y lo guarda compacto.

Uso:  pip install pyarrow shapely
      python3 herramientas/generar-mapa.py            (desde la carpeta app/)
Para otra ciudad, cambia CAJA, COLONIAS y SALIDA. Versiones: https://docs.overturemaps.org/release/
"""
import json
import os
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

import pyarrow.fs as fs
import pyarrow.parquet as pq
import shapely
from shapely.geometry import box
from shapely.ops import linemerge, unary_union

VERSION = '2026-12-16.0'
CAJA = (-101.30, 19.62, -101.09, 19.78)  # oeste, sur, este, norte
SALIDA = 'datos/mapa-morelia.json'
ESCALA = 1e5  # 1 unidad = 0.00001 grados, cerca de 1 metro

# Nivel de calle: 0 vía rápida o carretera, 1 avenida principal, 2 avenida, 3 calle conectora, 4 calle chica
NIVEL = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3,
         'residential': 4, 'living_street': 4, 'unclassified': 4, 'pedestrian': 4}
SIMPLIFICA = [3e-5, 3e-5, 3e-5, 4e-5, 5e-5]
# Nombre en los datos -> cómo se escribe en el mapa, y desde qué acercamiento se ve
COLONIAS = {
    'Centro Histórico': ('Centro', 12), 'Chapultepec Norte': ('Chapultepec Norte', 14), 'Chapultepec Sur': ('Chapultepec Sur', 14),
    'Félix Ireta': ('Félix Ireta', 14), 'Vista Bella': ('Vista Bella', 14), 'Las Américas': ('Las Américas', 14),
    'Nueva Valladolid': ('Nueva Valladolid', 14), 'Ventura Puente': ('Ventura Puente', 15),
    'Santa María de Guido': ('Santa María', 13), 'Lomas de Santa María': ('Lomas de Santa María', 15),
    'Tres Marías': ('Tres Marías', 13), 'Prados Verdes': ('Prados Verdes', 14),
    'La Huerta': ('La Huerta', 13), 'Industrial': ('Industrial', 14), 'Tenencia Morelos': ('Tenencia Morelos', 13),
    'Jesús del Monte': ('Jesús del Monte', 13),
    'Ciudad Industrial': ('Ciudad Industrial', 13), 'Molino de Parras': ('Molino de Parras', 15),
}
PARQUES = {'Bosque Cuauhtémoc': ('Bosque Cuauhtémoc', 14), 'Parque Zoológico Benito Juárez': ('Zoológico', 14)}
OMITE = ('Ampliación', 'Rincón', 'Rinconada', 'Fraccionamiento', 'Coto', 'Privada', 'Residencial')
ABREVIA = [('Avenida ', 'Av. '), ('Calzada ', 'Calz. '), ('Boulevard ', 'Blvd. '), ('Francisco I. ', ''), ('Francisco I ', ''),
           ('Circuito Periférico Paseo de la República', 'Periférico'), ('Periférico Independencia', 'Periférico'),
           ('Periférico Revolución', 'Periférico'), ('Periférico Oriente', 'Periférico'),
           (' Poniente', ''), (' Oriente', '')]

s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'),
                     tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))


def leer(tema, tipo):
    """Lee solo los bloques que tocan la CAJA, sin bajar el archivo mundial."""
    oeste, sur, este, norte = CAJA

    def de_archivo(ruta):
        arch = pq.ParquetFile(ruta, filesystem=s3)
        meta = arch.metadata
        col = {meta.schema.column(i).path: i for i in range(meta.num_columns)}
        bloques = []
        for g in range(meta.num_row_groups):
            est = {k: meta.row_group(g).column(col['bbox.' + k]).statistics for k in ('xmin', 'xmax', 'ymin', 'ymax')}
            if est['xmin'].min <= este and est['xmax'].max >= oeste and est['ymin'].min <= norte and est['ymax'].max >= sur:
                bloques.append(g)
        if not bloques:
            return []
        salida = []
        for x in arch.read_row_groups(bloques, columns=['geometry', 'bbox', 'names', 'subtype', 'class']).to_pylist():
            b = x['bbox']
            if b['xmin'] <= este and b['xmax'] >= oeste and b['ymin'] <= norte and b['ymax'] >= sur:
                salida.append((shapely.from_wkb(x['geometry']), (x['names'] or {}).get('primary'), x['subtype'], x['class']))
        return salida

    carpeta = f'overturemaps-us-west-2/release/{VERSION}/theme={tema}/type={tipo}'
    rutas = [a.path for a in s3.get_file_info(fs.FileSelector(carpeta))]
    with ThreadPoolExecutor(16) as hilos:
        return [x for lista in hilos.map(de_archivo, rutas) for x in lista]


def codificar(puntos):
    """[x0, y0, dx, dy, ...] en enteros: ocupa mucho menos que las coordenadas completas."""
    salida, px, py = [], 0, 0
    for lng, lat in puntos:
        x, y = round((lng - CAJA[0]) * ESCALA), round((lat - CAJA[1]) * ESCALA)
        if salida and x == px and y == py:
            continue
        salida += [x - px, y - py]
        px, py = x, y
    return salida


def lineas(geom):
    if geom.is_empty:
        return []
    if geom.geom_type == 'LineString':
        return [geom]
    return [g for g in getattr(geom, 'geoms', []) if g.geom_type == 'LineString']


def poligonos(geom):
    if geom.geom_type == 'Polygon':
        return [geom]
    return [g for g in getattr(geom, 'geoms', []) if g.geom_type == 'Polygon']


def unir(geoms, tolerancia):
    unidas = linemerge(unary_union(geoms)) if len(geoms) > 1 else geoms[0]
    return [codificar(l.simplify(tolerancia).coords) for l in lineas(unidas)]


def nombre_corto(nombre):
    for largo, corto in ABREVIA:
        nombre = nombre.replace(largo, corto)
    return nombre.strip()


def main():
    caja = box(*CAJA)
    calles, avenidas = defaultdict(list), defaultdict(list)
    for geom, nombre, subtipo, clase in leer('transportation', 'segment'):
        if subtipo != 'road' or clase not in NIVEL:
            continue
        geom, nivel = geom.intersection(caja), NIVEL[clase]
        calles[nivel] += lineas(geom)
        if nivel <= 2 and nombre and nombre.startswith(('Av', 'Per', 'Circuito Per', 'Calz', 'Boul')):
            avenidas[nombre_corto(nombre)] += lineas(geom)

    rios, agua = [], []
    for geom, nombre, subtipo, clase in leer('base', 'water'):
        geom = geom.intersection(caja)
        if clase == 'river' or (nombre or '').startswith('Río'):
            rios += lineas(geom)
        if subtipo in ('lake', 'reservoir', 'water', 'river'):
            agua += [p for p in poligonos(geom) if p.area > 1.5e-6]

    parques, etiquetas = [], []
    for geom, nombre, subtipo, clase in leer('base', 'land_use'):
        if clase in ('park', 'garden', 'recreation_ground', 'zoo', 'golf_course') or (clase == 'nature_reserve' and geom.area < 5e-3):
            parques += [p for p in poligonos(geom.intersection(caja)) if p.area > 1.2e-6]
        if nombre in PARQUES:
            etiquetas.append([*PARQUES[nombre], 'parque', *codificar(geom.representative_point().coords)])

    vistas, otras = set(), {}
    for geom, nombre, subtipo, clase in leer('divisions', 'division'):
        for clave, (texto, zoom) in COLONIAS.items():
            if nombre and nombre.lower() == clave.lower() and clave not in vistas and geom.within(caja):
                vistas.add(clave)
                etiquetas.append([texto, zoom, 'colonia', *codificar([geom.coords[0]])])
        # Las demás colonias solo se ven de cerca, y la app muestra las que quepan.
        if nombre and subtipo == 'neighborhood' and nombre.lower() not in {c.lower() for c in COLONIAS} and len(nombre) <= 22 and not nombre.startswith(OMITE) and geom.within(caja):
            otras.setdefault(nombre, [nombre, 16, 'colonia', *codificar([geom.coords[0]])])
    etiquetas += otras.values()
    print('Colonias sin encontrar:', sorted(set(COLONIAS) - vistas))

    largo = {n: sum(l.length for l in g) for n, g in avenidas.items()}
    datos = {
        'origen': [CAJA[0], CAJA[1]], 'escala': ESCALA, 'caja': CAJA,
        'fuente': f'Overture Maps {VERSION} (OpenStreetMap, TomTom), ODbL',
        'calles': [unir(calles[n], SIMPLIFICA[n]) for n in range(5)],
        'rios': unir(rios, 4e-5) if rios else [],
        'agua': [codificar(p.simplify(4e-5).exterior.coords) for p in poligonos(unary_union(agua))],
        'parques': [codificar(p.simplify(5e-5).exterior.coords) for p in poligonos(unary_union(parques))],
        'avenidas': [[n, unir(g, 4e-5)] for n, g in sorted(avenidas.items()) if largo[n] > 0.008],
        'etiquetas': etiquetas,
    }
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    with open(SALIDA, 'w', encoding='utf-8') as f:
        json.dump(datos, f, ensure_ascii=False, separators=(',', ':'))
    print({k: len(v) for k, v in datos.items() if isinstance(v, list)}, [len(c) for c in datos['calles']], os.path.getsize(SALIDA))
    print([a[0] for a in datos['avenidas']])


if __name__ == '__main__':
    main()
