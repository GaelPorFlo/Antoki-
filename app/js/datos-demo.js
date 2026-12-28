// Antoki · datos de demostración.
// Restaurantes y reseñas FICTICIOS, ubicados en colonias reales de Morelia (ubicación aproximada).
// La app los usa cuando no hay Supabase configurado. El mismo archivo genera sql/02_datos_demo.sql.
(function (raiz) {
  'use strict';

  // Momentos del día: la app elige uno según la hora.
  const MOMENTOS = [
    { id: 'madrugada', nombre: 'De madrugada', pregunta: '¿Qué se te antoja a esta hora?', emoji: '🌙', desde: 0, hasta: 6 },
    { id: 'desayuno', nombre: 'Para desayunar', pregunta: '¿Qué se te antoja desayunar?', emoji: '☀️', desde: 6, hasta: 12 },
    { id: 'comida', nombre: 'Para comer', pregunta: '¿Qué se te antoja comer?', emoji: '🍽️', desde: 12, hasta: 17 },
    { id: 'tarde', nombre: 'Para la tarde', pregunta: '¿Se te antoja algo para la tarde?', emoji: '☕', desde: 17, hasta: 19 },
    { id: 'cena', nombre: 'Para cenar', pregunta: '¿Qué se te antoja cenar?', emoji: '🌙', desde: 19, hasta: 24 }
  ];

  // Categorías universales (sirven para cualquier ciudad). orden = posición en el selector por momento.
  const CATEGORIAS = [
    { id: 'tacos', nombre: 'Tacos', emoji: '🌮', color: 'rosa', momentos: ['comida', 'cena', 'madrugada'] },
    { id: 'carnitas', nombre: 'Carnitas', emoji: '🐖', color: 'crema', momentos: ['desayuno', 'comida'] },
    { id: 'michoacana', nombre: 'Michoacana', emoji: '🫔', color: 'verde', momentos: ['desayuno', 'comida', 'cena'] },
    { id: 'desayunos', nombre: 'Desayunos', emoji: '🥞', color: 'crema', momentos: ['desayuno'] },
    { id: 'cafe', nombre: 'Café', emoji: '☕', color: 'gris', momentos: ['desayuno', 'tarde'] },
    { id: 'hamburguesas', nombre: 'Hamburguesas', emoji: '🍔', color: 'crema', momentos: ['comida', 'cena', 'madrugada'] },
    { id: 'pizza', nombre: 'Pizza', emoji: '🍕', color: 'rosa', momentos: ['comida', 'cena'] },
    { id: 'sushi', nombre: 'Sushi', emoji: '🍣', color: 'gris', momentos: ['comida', 'cena'] },
    { id: 'asiatica', nombre: 'Ramen y asiática', emoji: '🍜', color: 'crema', momentos: ['comida', 'cena'] },
    { id: 'mariscos', nombre: 'Mariscos', emoji: '🦐', color: 'azul', momentos: ['comida'] },
    { id: 'birria', nombre: 'Birria y pozole', emoji: '🍲', color: 'rosa', momentos: ['desayuno', 'comida', 'cena'] },
    { id: 'antojitos', nombre: 'Antojitos', emoji: '🌭', color: 'crema', momentos: ['cena', 'madrugada', 'tarde'] },
    { id: 'ligero', nombre: 'Algo ligero', emoji: '🥗', color: 'verde', momentos: ['desayuno', 'comida', 'tarde'] },
    { id: 'postres', nombre: 'Postres y nieves', emoji: '🍨', color: 'rosa', momentos: ['tarde', 'comida', 'cena'] }
  ];

  // Ciudades: solo Morelia activa en el piloto.
  const CIUDADES = [
    { id: 'morelia', nombre: 'Morelia', estado: 'Michoacán', activa: true, lat: 19.7026, lng: -101.1923 },
    { id: 'uruapan', nombre: 'Uruapan', estado: 'Michoacán', activa: false },
    { id: 'queretaro', nombre: 'Querétaro', estado: 'Querétaro', activa: false },
    { id: 'guadalajara', nombre: 'Guadalajara', estado: 'Jalisco', activa: false },
    { id: 'cdmx', nombre: 'Ciudad de México', estado: 'CDMX', activa: false }
  ];

  // Horarios: [días (0=domingo), abre, cierra]. Si cierra < abre, cierra después de medianoche.
  const TODOS = [0, 1, 2, 3, 4, 5, 6], LV = [1, 2, 3, 4, 5], LS = [1, 2, 3, 4, 5, 6];
  const H = (d, a, c) => ({ d, a, c });

  // servicios: llevar, domicilio, terraza, mascotas, estacionamiento, tarjeta, wifi, vegetariano
  const RESTAURANTES = [
    { id: 'el-guero', nombre: 'Taquería El Güero', colonia: 'Chapultepec Norte', lat: 19.6992, lng: -101.1738, precio: 1, fundador: true, emoji: '🌮',
      horario: [H([2, 3, 4, 5, 6, 0], '19:00', '01:30')], servicios: ['llevar', 'tarjeta'],
      descripcion: 'Taquería de banqueta con fila desde temprano. Famosa por su suadero.' },
    { id: 'don-chava', nombre: 'Carnitas Don Chava', colonia: 'Centro', lat: 19.6998, lng: -101.1996, precio: 1, fundador: true, emoji: '🐖',
      horario: [H(TODOS, '07:00', '15:30')], servicios: ['llevar', 'domicilio'],
      descripcion: 'Carnitas al estilo Michoacán, en cazo de cobre.' },
    { id: 'la-guerita', nombre: 'Corundas La Güerita', colonia: 'Centro', lat: 19.7041, lng: -101.1902, precio: 1, fundador: false, emoji: '🫔',
      horario: [H(LS, '08:00', '13:30'), H([0], '08:00', '14:00')], servicios: ['llevar'],
      descripcion: 'Corundas y uchepos hechos en casa, con su salsa y crema de rancho.' },
    { id: 'cafe-lua', nombre: 'Café Lúa', colonia: 'Centro', lat: 19.7019, lng: -101.1941, precio: 2, fundador: true, emoji: '☕',
      horario: [H(TODOS, '08:00', '21:30')], servicios: ['wifi', 'tarjeta', 'mascotas', 'terraza'],
      descripcion: 'Café de especialidad con granos de Michoacán y Chiapas. Buen lugar para trabajar.' },
    { id: 'hotcakeria', nombre: 'La Hotcakería', colonia: 'Chapultepec Sur', lat: 19.6931, lng: -101.1769, precio: 2, fundador: true, emoji: '🥞',
      horario: [H([2, 3, 4, 5, 6, 0], '08:00', '14:30')], servicios: ['tarjeta', 'estacionamiento', 'mascotas'],
      descripcion: 'Desayunos todo el fin de semana con fila. Sus hotcakes son el motivo.' },
    { id: 'burger-patio', nombre: 'Burger Patio', colonia: 'Centro', lat: 19.7052, lng: -101.1958, precio: 2, fundador: false, emoji: '🍔',
      horario: [H(TODOS, '13:00', '23:30')], servicios: ['tarjeta', 'terraza', 'domicilio', 'llevar'],
      descripcion: 'Hamburguesas al carbón en un patio de casona del centro.' },
    { id: 'forno-12', nombre: 'Forno 12', colonia: 'Félix Ireta', lat: 19.6919, lng: -101.1883, precio: 2, fundador: true, emoji: '🍕',
      horario: [H([2, 3, 4, 5, 6, 0], '13:30', '23:00')], servicios: ['tarjeta', 'domicilio', 'vegetariano'],
      descripcion: 'Pizza napolitana en horno de leña.' },
    { id: 'ramen-kumo', nombre: 'Ramen Kumo', colonia: 'Las Américas', lat: 19.6955, lng: -101.1622, precio: 2, fundador: false, emoji: '🍜',
      horario: [H([1, 3, 4, 5, 6, 0], '13:00', '22:00')], servicios: ['tarjeta', 'estacionamiento'],
      descripcion: 'Caldo que se cocina 12 horas. Pocas mesas, mucho sabor.' },
    { id: 'sushi-nami', nombre: 'Sushi Nami', colonia: 'Altozano', lat: 19.6648, lng: -101.1613, precio: 3, fundador: false, emoji: '🍣',
      horario: [H(TODOS, '13:00', '23:00')], servicios: ['tarjeta', 'estacionamiento', 'domicilio', 'vegetariano'],
      descripcion: 'Sushi de barra con pescado fresco que llega del Pacífico.' },
    { id: 'el-faro', nombre: 'Mariscos El Faro', colonia: 'Ventura Puente', lat: 19.6958, lng: -101.1838, precio: 2, fundador: true, emoji: '🦐',
      horario: [H(TODOS, '11:00', '18:30')], servicios: ['tarjeta', 'llevar', 'terraza'],
      descripcion: 'Cocina sinaloense con aguachiles que pican de verdad.' },
    { id: 'hotdogs-tono', nombre: 'Hot Dogs Toño', colonia: 'Vista Bella', lat: 19.6823, lng: -101.1946, precio: 1, fundador: false, emoji: '🌭',
      horario: [H(TODOS, '19:00', '01:00')], servicios: ['llevar'],
      descripcion: 'El carrito de dogos de la colonia. Abierto hasta tarde.' },
    { id: 'la-frontera', nombre: 'Burritos La Frontera', colonia: 'Nueva Valladolid', lat: 19.7113, lng: -101.1602, precio: 1, fundador: false, emoji: '🌯',
      horario: [H(LS, '13:00', '23:00')], servicios: ['llevar', 'domicilio', 'vegetariano'],
      descripcion: 'Burritos norteños en tortilla de harina hecha a mano.' },
    { id: 'gazpachos-mary', nombre: 'Gazpachos Doña Mary', colonia: 'Centro', lat: 19.7031, lng: -101.1878, precio: 1, fundador: false, emoji: '🍉',
      horario: [H(TODOS, '10:00', '21:00')], servicios: ['llevar', 'vegetariano'],
      descripcion: 'El clásico gazpacho moreliano: mango, jícama, piña, queso y chile.' },
    { id: 'nieves-portal', nombre: 'Nieves El Portal', colonia: 'Centro', lat: 19.7024, lng: -101.1915, precio: 1, fundador: true, emoji: '🍨',
      horario: [H(TODOS, '11:00', '21:30')], servicios: ['llevar', 'vegetariano'],
      descripcion: 'Nieve de pasta de receta familiar, a unos pasos de la catedral.' },
    { id: 'la-casona', nombre: 'Pozolería La Casona', colonia: 'Santa María de Guido', lat: 19.6829, lng: -101.1757, precio: 2, fundador: false, emoji: '🍲',
      horario: [H([4, 5, 6, 0], '18:00', '23:30')], servicios: ['tarjeta', 'estacionamiento', 'terraza'],
      descripcion: 'Pozole rojo y blanco los fines de semana, con tostadas y música.' },
    { id: 'dona-lupe', nombre: 'Enchiladas Doña Lupe', colonia: 'Centro', lat: 19.6996, lng: -101.1925, precio: 1, fundador: false, emoji: '🫓',
      horario: [H(TODOS, '18:00', '23:00')], servicios: ['llevar'],
      descripcion: 'Enchiladas placeras con pollo, papa y zanahoria, como en la plaza.' },
    { id: 'verde-bowl', nombre: 'Verde Bowl', colonia: 'Tres Marías', lat: 19.6627, lng: -101.1452, precio: 2, fundador: false, emoji: '🥗',
      horario: [H(LS, '09:00', '20:00')], servicios: ['tarjeta', 'vegetariano', 'wifi', 'mascotas'],
      descripcion: 'Bowls, ensaladas y licuados. Opciones veganas.' },
    { id: 'el-compadre', nombre: 'Birriería El Compadre', colonia: 'Lomas de Santa María', lat: 19.6791, lng: -101.1813, precio: 2, fundador: true, emoji: '🍲',
      horario: [H(TODOS, '08:00', '16:00')], servicios: ['llevar', 'estacionamiento'],
      descripcion: 'Birria de res en consomé y quesabirrias en comal.' },
    { id: 'la-calzada', nombre: 'Cafetería La Calzada', colonia: 'Centro', lat: 19.7016, lng: -101.1847, precio: 2, fundador: false, emoji: '🍫',
      horario: [H(TODOS, '09:00', '22:00')], servicios: ['tarjeta', 'terraza', 'wifi'],
      descripcion: 'Chocolate de metate y pasteles, junto a la Calzada.' },
    { id: 'los-primos', nombre: 'Tacos de Canasta Los Primos', colonia: 'Camelinas', lat: 19.6887, lng: -101.1655, precio: 1, fundador: false, emoji: '🧺',
      horario: [H(LS, '08:00', '13:00')], servicios: ['llevar'],
      descripcion: 'La canasta llega a las 8 y a las 12 ya casi no hay.' },
    { id: 'bao-bao', nombre: 'Bao Bao', colonia: 'Chapultepec Norte', lat: 19.7004, lng: -101.1712, precio: 2, fundador: false, emoji: '🥟',
      horario: [H([2, 3, 4, 5, 6], '13:00', '22:30')], servicios: ['tarjeta', 'vegetariano', 'llevar'],
      descripcion: 'Baos, dumplings y pad thai en un local pequeño.' },
    { id: 'dona-chuy', nombre: 'Gorditas Doña Chuy', colonia: 'Félix Ireta', lat: 19.6905, lng: -101.1902, precio: 1, fundador: false, emoji: '🫓',
      horario: [H(LS, '08:00', '14:00')], servicios: ['llevar', 'vegetariano'],
      descripcion: 'Gorditas de comal con guisos del día.' }
  ];

  // q = calidad media (1-5), n = cuántas reseñas de ejemplo genera.
  // et = etiquetas del platillo (vegetariano, picante, para compartir).
  const PLATILLOS = [
    ['suadero-guero', 'el-guero', 'tacos', 'Tacos de suadero', 25, 'c/u', '🌮', 4.8, 96, [], 'Suadero dorado en su grasa, tortilla doblada y salsa de chile de árbol.'],
    ['pastor-guero', 'el-guero', 'tacos', 'Tacos al pastor', 22, 'c/u', '🌮', 4.6, 74, [], 'Del trompo, con piña y cebolla.'],
    ['gringa-guero', 'el-guero', 'tacos', 'Gringa de pastor', 65, '', '🧀', 4.5, 31, [], 'Tortilla de harina con queso y pastor.'],
    ['volcan-guero', 'el-guero', 'tacos', 'Volcán de suadero', 38, '', '🌋', 4.3, 18, [], 'Tostada con queso gratinado y suadero.'],
    ['maciza-chava', 'don-chava', 'carnitas', 'Taco de maciza', 24, 'c/u', '🌮', 4.8, 88, [], 'Maciza jugosa, con cilantro, cebolla y salsa verde.'],
    ['surtido-chava', 'don-chava', 'carnitas', 'Kilo de surtido', 390, 'kg', '🐖', 4.7, 52, ['compartir'], 'Maciza, buche, cuerito y costilla. Con tortillas y salsas.'],
    ['cuerito-chava', 'don-chava', 'carnitas', 'Taco de cuerito', 22, 'c/u', '🌮', 4.4, 23, [], 'Cuerito suave, para los que saben.'],
    ['torta-chava', 'don-chava', 'carnitas', 'Torta de carnitas', 60, '', '🥪', 4.5, 27, [], 'Bolillo dorado con maciza y aguacate.'],
    ['corundas-guerita', 'la-guerita', 'michoacana', 'Corundas con crema', 18, 'c/u', '🫔', 4.7, 61, ['vegetariano'], 'Corundas triangulares con salsa de jitomate, crema y queso.'],
    ['uchepos-guerita', 'la-guerita', 'michoacana', 'Uchepos con crema', 22, 'c/u', '🌽', 4.8, 44, ['vegetariano'], 'Tamal de elote tierno, dulce y suave.'],
    ['atole-guerita', 'la-guerita', 'michoacana', 'Atole de grano', 28, '', '🥣', 4.6, 19, ['vegetariano'], 'Atole verde de elote con anís, como en los pueblos.'],
    ['capuchino-lua', 'cafe-lua', 'cafe', 'Capuchino', 55, '', '☕', 4.6, 58, ['vegetariano'], 'Espresso de Michoacán con leche texturizada.'],
    ['latte-cajeta-lua', 'cafe-lua', 'cafe', 'Latte de cajeta', 68, '', '🥛', 4.8, 41, ['vegetariano'], 'El favorito de la casa: latte con cajeta artesanal.'],
    ['croissant-lua', 'cafe-lua', 'cafe', 'Croissant de almendra', 58, '', '🥐', 4.4, 22, ['vegetariano'], 'Hojaldre con crema de almendra.'],
    ['chilaquiles-lua', 'cafe-lua', 'desayunos', 'Chilaquiles verdes', 125, '', '🍳', 4.5, 36, [], 'Con pollo o huevo, crema y queso fresco.'],
    ['hotcakes-hk', 'hotcakeria', 'desayunos', 'Hotcakes de mantequilla', 98, '', '🥞', 4.8, 83, ['vegetariano'], 'Tres hotcakes esponjosos con mantequilla y miel de maple.'],
    ['hotcakes-cajeta-hk', 'hotcakeria', 'desayunos', 'Hotcakes con plátano y cajeta', 115, '', '🍌', 4.7, 39, ['vegetariano'], 'Con plátano caramelizado y cajeta de Celaya.'],
    ['enfrijoladas-hk', 'hotcakeria', 'desayunos', 'Enfrijoladas', 108, '', '🫘', 4.3, 21, ['vegetariano'], 'Rellenas de queso con crema y aguacate.'],
    ['clasica-patio', 'burger-patio', 'hamburguesas', 'Hamburguesa clásica', 145, '', '🍔', 4.6, 67, [], 'Carne de res al carbón, queso americano, lechuga y tomate.'],
    ['smash-patio', 'burger-patio', 'hamburguesas', 'Smash doble', 179, '', '🍔', 4.7, 48, [], 'Dos carnes delgadas con queso fundido y cebolla caramelizada.'],
    ['papas-patio', 'burger-patio', 'hamburguesas', 'Papas trufadas', 89, '', '🍟', 4.2, 26, ['vegetariano', 'compartir'], 'Papas gajo con aceite de trufa y parmesano.'],
    ['margarita-forno', 'forno-12', 'pizza', 'Pizza margarita', 215, '', '🍕', 4.7, 57, ['vegetariano', 'compartir'], 'Tomate San Marzano, mozzarella y albahaca.'],
    ['chorizo-forno', 'forno-12', 'pizza', 'Pizza de chorizo y jalapeño', 245, '', '🍕', 4.6, 33, ['picante', 'compartir'], 'Chorizo, jalapeño y un toque de miel picante.'],
    ['calzone-forno', 'forno-12', 'pizza', 'Calzone de jamón y hongos', 195, '', '🥟', 4.3, 14, [], 'Cerrado, dorado y con mucho queso.'],
    ['tonkotsu-kumo', 'ramen-kumo', 'asiatica', 'Ramen tonkotsu', 215, '', '🍜', 4.7, 64, [], 'Caldo de cerdo cremoso, chashu y huevo marinado.'],
    ['miso-kumo', 'ramen-kumo', 'asiatica', 'Ramen miso picante', 225, '', '🌶️', 4.5, 29, ['picante'], 'Miso rojo con aceite de chile.'],
    ['gyozas-kumo', 'ramen-kumo', 'asiatica', 'Gyozas de cerdo', 115, '', '🥟', 4.4, 25, ['compartir'], 'Seis piezas doradas por abajo.'],
    ['roll-camaron-nami', 'sushi-nami', 'sushi', 'Roll de camarón empanizado', 169, '', '🍣', 4.5, 46, [], 'Relleno de camarón, queso crema y aguacate.'],
    ['nigiri-nami', 'sushi-nami', 'sushi', 'Nigiri de salmón', 125, '', '🍣', 4.7, 28, [], 'Cuatro piezas de salmón noruego.'],
    ['roll-vegetal-nami', 'sushi-nami', 'sushi', 'Roll vegetal', 139, '', '🥒', 4.1, 12, ['vegetariano'], 'Pepino, aguacate, mango y zanahoria.'],
    ['aguachile-faro', 'el-faro', 'mariscos', 'Aguachile verde', 199, '', '🦐', 4.8, 55, ['picante', 'compartir'], 'Camarón crudo en chile serrano y limón, con pepino y cebolla morada.'],
    ['tostada-faro', 'el-faro', 'mariscos', 'Tostada de ceviche', 58, '', '🐟', 4.5, 37, [], 'Ceviche de pescado estilo Sinaloa.'],
    ['coctel-faro', 'el-faro', 'mariscos', 'Cóctel de camarón', 165, '', '🍤', 4.4, 24, [], 'Con su salsa, aguacate y galletas saladas.'],
    ['sencillo-tono', 'hotdogs-tono', 'antojitos', 'Hot dog sencillo', 38, '', '🌭', 4.4, 49, [], 'Salchicha envuelta en tocino, con jitomate y cebolla.'],
    ['especial-tono', 'hotdogs-tono', 'antojitos', 'Dogo especial', 58, '', '🌭', 4.6, 42, [], 'Doble salchicha, champiñones, queso y jalapeño.'],
    ['arrachera-frontera', 'la-frontera', 'antojitos', 'Burrito de arrachera', 125, '', '🌯', 4.6, 38, [], 'Arrachera, frijoles, arroz y guacamole.'],
    ['veg-frontera', 'la-frontera', 'antojitos', 'Burrito vegetariano', 98, '', '🌯', 4.2, 15, ['vegetariano'], 'Nopales, frijol, queso y pico de gallo.'],
    ['gazpacho-mary', 'gazpachos-mary', 'postres', 'Gazpacho moreliano', 52, '', '🥭', 4.7, 59, ['vegetariano', 'picante'], 'Mango, jícama y piña picados, con queso Cotija, chile y limón.'],
    ['agua-mary', 'gazpachos-mary', 'postres', 'Agua fresca del día', 30, '', '🍹', 4.2, 13, ['vegetariano'], 'Jamaica, horchata o fruta de temporada.'],
    ['nieve-pasta-portal', 'nieves-portal', 'postres', 'Nieve de pasta', 45, '', '🍨', 4.8, 71, ['vegetariano'], 'Nieve de leche con canela y almendra, receta tradicional de Morelia.'],
    ['zarzamora-portal', 'nieves-portal', 'postres', 'Nieve de zarzamora', 42, '', '🫐', 4.5, 27, ['vegetariano'], 'Hecha con zarzamora de Michoacán.'],
    ['pozole-casona', 'la-casona', 'birria', 'Pozole rojo', 135, '', '🍲', 4.6, 44, [], 'Con maciza y cabeza, tostadas y crema.'],
    ['tostadas-casona', 'la-casona', 'birria', 'Tostadas de pata', 48, '', '🥙', 4.1, 17, [], 'Pata en vinagre, lechuga, crema y salsa.'],
    ['placeras-lupe', 'dona-lupe', 'michoacana', 'Enchiladas placeras', 145, '', '🫓', 4.7, 53, [], 'Con pollo frito, papas y zanahorias, queso y salsa de chile guajillo.'],
    ['bunuelos-lupe', 'dona-lupe', 'postres', 'Buñuelos con miel', 42, '', '🍯', 4.4, 16, ['vegetariano'], 'Crujientes, con miel de piloncillo.'],
    ['bowl-verde', 'verde-bowl', 'ligero', 'Bowl de pollo y quinoa', 168, '', '🥗', 4.5, 34, [], 'Quinoa, pollo a la plancha, aguacate y aderezo de cilantro.'],
    ['betabel-verde', 'verde-bowl', 'ligero', 'Ensalada de betabel y cabra', 148, '', '🥬', 4.6, 22, ['vegetariano'], 'Betabel rostizado, queso de cabra y nuez.'],
    ['licuado-verde', 'verde-bowl', 'ligero', 'Licuado verde', 68, '', '🥤', 4.0, 11, ['vegetariano'], 'Espinaca, piña, pepino y jengibre.'],
    ['birria-compadre', 'el-compadre', 'birria', 'Birria en consomé', 145, '', '🍲', 4.7, 62, [], 'Birria de res con su consomé, cebolla, cilantro y tortillas.'],
    ['quesabirria-compadre', 'el-compadre', 'tacos', 'Quesabirria', 38, 'c/u', '🌮', 4.8, 47, [], 'Tortilla dorada en la grasa del consomé, con queso.'],
    ['chocolate-calzada', 'la-calzada', 'cafe', 'Chocolate de metate', 58, '', '🍫', 4.6, 32, ['vegetariano'], 'Chocolate de Michoacán, espumoso, con agua o leche.'],
    ['tresleches-calzada', 'la-calzada', 'postres', 'Pastel tres leches', 72, '', '🍰', 4.3, 19, ['vegetariano'], 'Rebanada generosa con fresas.'],
    ['canasta-primos', 'los-primos', 'tacos', 'Tacos de canasta (5)', 55, '', '🧺', 4.5, 41, [], 'De chicharrón, papa, frijol y adobo.'],
    ['bao-cerdo', 'bao-bao', 'asiatica', 'Bao de cerdo', 125, '', '🥟', 4.6, 29, [], 'Dos piezas de pan al vapor con panza de cerdo glaseada.'],
    ['padthai-bao', 'bao-bao', 'asiatica', 'Pad thai', 179, '', '🍝', 4.4, 21, ['vegetariano'], 'Con tofu o pollo, cacahuate y limón.'],
    ['dumplings-bao', 'bao-bao', 'asiatica', 'Dumplings de verduras', 109, '', '🥟', 5.0, 3, ['vegetariano'], 'Pocos los han probado, pero a todos les encantaron.'],
    ['gorditas-chuy', 'dona-chuy', 'antojitos', 'Gorditas de chicharrón', 28, 'c/u', '🫓', 4.6, 35, [], 'Chicharrón prensado en salsa verde, en gordita de comal.'],
    ['gorditas-rajas-chuy', 'dona-chuy', 'antojitos', 'Gorditas de rajas con queso', 28, 'c/u', '🫓', 4.4, 14, ['vegetariano'], 'Rajas poblanas con crema y queso.']
  ].map(([id, restaurante, categoria, nombre, precio, unidad, emoji, q, n, etiquetas, descripcion]) =>
    ({ id, restaurante, categoria, nombre, precio, unidad, emoji, q, n, etiquetas, descripcion }));

  const ETIQUETAS_RESENA = ['Muy sabroso', 'Buen precio', 'Porción grande', 'Rápido', 'Lo repetiría', 'Picante', 'Buena atención', 'Bonito lugar'];

  // Niveles de reseñador. Puntos = 10 por reseña + 1 por cada "de acuerdo" recibido.
  const NIVELES = [
    { n: 0, nombre: 'Recién llegado', desde: 0 },
    { n: 1, nombre: 'Curioso', desde: 10 },
    { n: 2, nombre: 'Buen diente', desde: 50 },
    { n: 3, nombre: 'Antojólogo', desde: 150 },
    { n: 4, nombre: 'Crítico local', desde: 400 },
    { n: 5, nombre: 'Leyenda del sabor', desde: 1000 }
  ];

  // ---------- Generador de reseñas de ejemplo (determinista: siempre da lo mismo) ----------
  const NOMBRES = ['Mariana R.', 'Jorge L.', 'Fernanda G.', 'Luis M.', 'Ana Sofía P.', 'Diego H.', 'Valeria C.', 'Ricardo T.', 'Daniela V.',
    'Emilio S.', 'Ximena A.', 'Carlos B.', 'Paola N.', 'Andrés F.', 'Regina O.', 'Santiago E.', 'Camila J.', 'Héctor D.', 'Lucía Q.',
    'Alejandro Z.', 'Renata U.', 'Iván K.', 'Montserrat Y.', 'Rodrigo W.', 'Itzel M.', 'Óscar P.', 'Natalia L.', 'Pablo R.', 'Brenda G.', 'Tomás C.'];

  const FRASES = {
    5: ['De lo mejor que he probado en Morelia.', 'Perfecto, no le cambiaría nada.', 'Ya es parada obligada cada semana.', 'Vale cada peso, y la fila también.',
      'Llevé a mis papás y quedaron encantados.', 'El sabor está buenísimo, se nota que es hecho con cariño.', 'Sin duda volvería. Pídanlo con todo.'],
    4: ['Muy bueno, solo tardaron un poco.', 'Rico y bien servido. La salsa podría picar más.', 'Buen sabor y buen precio.', 'Me gustó mucho, aunque se llena rápido.',
      'Muy rico, el lugar es sencillo pero vale la pena.', 'Bastante bueno, regresaría a probar otras cosas.'],
    3: ['Está bien, nada del otro mundo.', 'Normal. Esperaba más por lo que dicen.', 'Rico pero caro para la porción.', 'Ese día no estuvo tan bueno como la vez pasada.'],
    2: ['Llegó frío y tardaron mucho.', 'No me convenció, le faltó sabor.', 'Muy poca porción para el precio.'],
    1: ['Mala experiencia, no regreso.', 'No estaba fresco.']
  };
  const FRASES_CAT = {
    tacos: ['La tortilla dorada con la grasita es otra cosa. Pide la salsa de chile de árbol.', 'De noche se llena, llega antes de las 10.', 'Los tacos vienen bien servidos y la salsa roja pica rico.'],
    carnitas: ['La maciza se deshace. Llega temprano porque se acaba.', 'Las carnitas como deben ser, en cazo de cobre.', 'El cuerito está suavecito, para los que saben.'],
    michoacana: ['Sabe a como las hacía mi abuela.', 'La salsa de jitomate es lo mejor. Muy michoacano.', 'Perfecto para llevar visitas que no conocen la comida de aquí.'],
    desayunos: ['Esponjosos y nada pesados. Vale la pena la espera.', 'Desayuno de fin de semana perfecto.', 'Buena porción, el café es de refill.'],
    cafe: ['El café está muy bien preparado y el lugar es tranquilo.', 'Buen wifi y buen café, ideal para trabajar.', 'Se nota que es café de especialidad.'],
    hamburguesas: ['La carne jugosa y el pan suavecito.', 'Las papas son lo mejor, pide extra.', 'De las mejores hamburguesas del centro.'],
    pizza: ['La masa delgadita y bien dorada, como en Italia.', 'Ingredientes frescos y horno de leña. Muy buena.', 'Para compartir alcanza para dos.'],
    sushi: ['Pescado fresco, se nota la diferencia.', 'El empanizado crujiente y no grasoso.', 'Buena presentación y atención rápida.'],
    asiatica: ['El caldo tiene muchísimo sabor.', 'Perfecto para un día de lluvia.', 'Porciones grandes, el huevo marinado es lo mejor.'],
    mariscos: ['El aguachile pica de verdad, pide con cerveza.', 'Camarón fresco y bien preparado.', 'Muy buenos mariscos para estar lejos del mar.'],
    birria: ['El consomé revive a cualquiera.', 'Carne suavecita y bien sazonada.', 'Ideal para el domingo con la familia.'],
    antojitos: ['Justo lo que se antoja saliendo de la fiesta.', 'Baratos y muy ricos.', 'El clásico de la colonia, nunca falla.'],
    ligero: ['Fresco y con buenas porciones.', 'Rico y saludable, sin sacrificar sabor.', 'Buena opción para comer ligero entre semana.'],
    postres: ['El postre perfecto después de caminar por el centro.', 'Muy refrescante, pide con chile.', 'Tradición moreliana en cada cucharada.']
  };
  const ASPECTOS = ['Muy sabroso', 'Buen precio', 'Porción grande', 'Rápido', 'Buena atención', 'Bonito lugar'];

  function semilla(texto) {
    let h = 2166136261;
    for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function azar(s) { // mulberry32
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const FECHA_BASE = Date.UTC(2026, 11, 15, 20, 0, 0);

  function calificacion(r, q) {
    // Distribución alrededor de q, sesgada hacia arriba como en las reseñas reales.
    const x = q + 0.18 + (r() + r() + r() - 1.5) * 1.1;
    return Math.max(1, Math.min(5, Math.round(x)));
  }

  function generarResenas() {
    const lista = [];
    for (const p of PLATILLOS) {
      const r = azar(semilla(p.id));
      const pico = p.etiquetas.includes('picante');
      for (let i = 0; i < p.n; i++) {
        const cal = p.n <= 3 ? 5 : calificacion(r, p.q);
        const etiquetas = [];
        if (cal >= 4 && r() < 0.75) etiquetas.push('Lo repetiría');
        if (cal === 3 && r() < 0.2) etiquetas.push('Lo repetiría');
        const k = cal >= 4 ? 1 + Math.floor(r() * 3) : Math.floor(r() * 2);
        for (let j = 0; j < k; j++) {
          const a = ASPECTOS[Math.floor(r() * ASPECTOS.length)];
          if (!etiquetas.includes(a) && (cal >= 4 || a === 'Buen precio' || a === 'Rápido')) etiquetas.push(a);
        }
        if (pico && r() < 0.5) etiquetas.push('Picante');
        let texto = '';
        const t = r();
        if (t < 0.62) {
          const pool = cal >= 4 && r() < 0.55 ? FRASES_CAT[p.categoria] : FRASES[cal];
          texto = pool[Math.floor(r() * pool.length)];
        }
        const nivel = Math.min(5, Math.floor(r() * r() * 6));
        const utiles = texto ? Math.floor(r() * r() * (cal >= 4 ? 140 : 40)) : Math.floor(r() * 6);
        lista.push({
          id: `demo-${p.id}-${i}`,
          platillo: p.id,
          calificacion: cal,
          etiquetas,
          texto,
          autor: NOMBRES[Math.floor(r() * NOMBRES.length)],
          nivel,
          fundador: r() < 0.12,
          acuerdo: utiles,
          encanta: Math.floor(utiles * r() * 0.45),
          fecha: new Date(FECHA_BASE - Math.floor(r() * 160 * 864e5) - Math.floor(r() * 864e5)).toISOString(),
          origen: 'demo'
        });
      }
    }
    return lista;
  }

  const DEMO = { MOMENTOS, CATEGORIAS, CIUDADES, RESTAURANTES, PLATILLOS, ETIQUETAS_RESENA, NIVELES, generarResenas };
  if (typeof module === 'object' && module.exports) module.exports = DEMO;
  else raiz.ANTOKI_DEMO = DEMO;
})(typeof self !== 'undefined' ? self : this);
