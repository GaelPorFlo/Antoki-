-- Antoki · 03 · Borrar los datos de demostración
-- Córrelo cuando empieces a cargar restaurantes reales. Borra SOLO lo marcado como demo
-- (restaurantes demo = true, y con ellos sus platillos y reseñas). Lo real no se toca.
delete from public.antoki_restaurantes where demo;
delete from public.antoki_resenas where origen = 'demo';
