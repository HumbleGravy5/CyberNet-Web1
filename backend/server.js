require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// --- Bloques horarios permitidos ---
const HORARIOS_DISPONIBLES = [
  '09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00', '12:00 - 13:00',
  '13:00 - 14:00', '14:00 - 15:00', '15:00 - 16:00', '16:00 - 17:00',
  '17:00 - 18:00', '18:00 - 19:00', '19:00 - 20:00', '20:00 - 21:00',
  '21:00 - 22:00'
];

// --- Conexión a MongoDB ---
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('Conectado a MongoDB');
    await inicializarDatosBase();
  })
  .catch((err) => {
    console.error('Error conectando a MongoDB:', err.message);
    process.exit(1);
  });

// --- Modelos ---
const usuarioSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  rol: { type: String, default: 'cliente' },
  saldo: { type: Number, default: 15000 }
}, { timestamps: true });

const reservaSchema = new mongoose.Schema({
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', default: null },
  clienteNombre: { type: String, required: true },
  equipo: { type: String, required: true },
  tipo: { type: String, required: true },
  precio: { type: Number, required: true },
  fecha: { type: String, required: true },     // YYYY-MM-DD
  horario: { type: String, required: true },   // Ej: "18:00 - 19:00"
  origen: { type: String, enum: ['web', 'operativo'], default: 'web' },
  estado: { type: String, enum: ['Reservada', 'En Curso', 'Cobrada', 'Cancelada'], default: 'Reservada' },
  metodoPago: { type: String, default: null }
}, { timestamps: true });

const tarifaSchema = new mongoose.Schema({
  id_tarifa: { type: String, required: true, unique: true },
  descripcion: { type: String, required: true },
  precio: { type: Number, required: true },
  moneda: { type: String, default: 'CLP' },
  minutos: { type: Number, default: 60 }
});

const equipoSchema = new mongoose.Schema({
  id_equipo: { type: String, required: true, unique: true },
  tipo: { type: String, required: true },
  precio: { type: Number, required: true },
  estado: { type: String, enum: ['disponible', 'mantenimiento'], default: 'disponible' }
});

const Usuario = mongoose.model('Usuario', usuarioSchema);
const Reserva = mongoose.model('Reserva', reservaSchema);
const Tarifa = mongoose.model('Tarifa', tarifaSchema);
const Equipo = mongoose.model('Equipo', equipoSchema);

async function inicializarDatosBase() {
  if (await Tarifa.countDocuments() === 0) {
    await Tarifa.insertMany([
      { id_tarifa: 'T01', descripcion: 'Hora Office', precio: 5000, moneda: 'CLP', minutos: 60 },
      { id_tarifa: 'T02', descripcion: 'Hora CloudePro', precio: 7000, moneda: 'CLP', minutos: 60 },
      { id_tarifa: 'T03', descripcion: 'Zona Estudio + PC', precio: 10000, moneda: 'CLP', minutos: 60 },
      { id_tarifa: 'T04', descripcion: 'Impresión por página (B/N)', precio: 100, moneda: 'CLP', minutos: 0 },
      { id_tarifa: 'T05', descripcion: 'Impresión por página (Color)', precio: 300, moneda: 'CLP', minutos: 0 }
    ]);
  }

  if (await Equipo.countDocuments() === 0) {
    await Equipo.insertMany([
      { id_equipo: 'PC-01', tipo: 'CloudePro', precio: 7000, estado: 'disponible' },
      { id_equipo: 'PC-02', tipo: 'CloudePro', precio: 7000, estado: 'disponible' },
      { id_equipo: 'PC-03', tipo: 'CloudePro', precio: 7000, estado: 'disponible' },
      { id_equipo: 'PC-04', tipo: 'Office', precio: 5000, estado: 'disponible' },
      { id_equipo: 'PC-05', tipo: 'Office', precio: 5000, estado: 'disponible' },
      { id_equipo: 'PC-06', tipo: 'Office', precio: 5000, estado: 'disponible' },
      { id_equipo: 'PC-07', tipo: 'Office', precio: 5000, estado: 'disponible' },
      { id_equipo: 'PC-08', tipo: 'Office', precio: 5000, estado: 'disponible' }
    ]);
  }
}

// --- Middlewares ---
function autenticarJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }
  try {
    req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o vencido' });
  }
}

function soloAdmin(req, res, next) {
  if (req.user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado: requiere rol administrador.' });
  }
  next();
}

// ==========================================
// RUTAS PÚBLICAS
// ==========================================

app.get('/api/horarios', (req, res) => {
  res.json(HORARIOS_DISPONIBLES);
});

app.post('/api/registro', async (req, res) => {
  try {
    const { nombre, email, password } = req.body;
    if (!nombre || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Datos inválidos. La contraseña debe tener al menos 6 caracteres.' });
    }
    const existe = await Usuario.findOne({ email });
    if (existe) return res.status(409).json({ error: 'El correo ya está registrado.' });

    const passwordHash = await bcrypt.hash(password, 10);
    const nuevoUsuario = await Usuario.create({ nombre, email, password: passwordHash });

    res.status(201).json({
      mensaje: 'Usuario registrado exitosamente',
      usuario: { id: nuevoUsuario._id, nombre: nuevoUsuario.nombre, email: nuevoUsuario.email }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Debes ingresar correo y contraseña.' });

    const usuario = await Usuario.findOne({ email });
    if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
      return res.status(401).json({ error: 'Credenciales incorrectas.' });
    }

    const token = jwt.sign(
      { id: usuario._id, email: usuario.email, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
    );

    res.json({
      mensaje: 'Inicio de sesión exitoso',
      token,
      usuario: { id: usuario._id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, saldo: usuario.saldo }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

app.get('/api/tarifas', async (req, res) => {
  try {
    const tarifas = await Tarifa.find().sort({ id_tarifa: 1 });
    res.json(tarifas);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener tarifas' });
  }
});

// ==========================================
// RUTAS PROTEGIDAS (CLIENTES Y ADMIN)
// ==========================================

app.get('/api/perfil', autenticarJWT, async (req, res) => {
  try {
    const usuario = await Usuario.findById(req.user.id).select('-password');
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(usuario);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener perfil' });
  }
});

app.post('/api/saldo/recargar', autenticarJWT, async (req, res) => {
  try {
    const { monto, metodo } = req.body;
    const montoNum = Number(monto);
    if (!montoNum || montoNum < 1000 || !metodo) {
      return res.status(400).json({ error: 'Monto mínimo $1000 y método de pago requerido.' });
    }

    const usuario = await Usuario.findByIdAndUpdate(
      req.user.id,
      { $inc: { saldo: montoNum } },
      { new: true }
    ).select('-password');

    res.json({
      mensaje: `¡Recarga exitosa! Se abonaron $${montoNum} mediante ${metodo}.`,
      saldo: usuario.saldo
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al recargar saldo' });
  }
});

// Equipos filtrados por fecha y horario (bloquea reservas web y sesiones del panel operativo)
app.get('/api/equipos', autenticarJWT, async (req, res) => {
  try {
    const fecha = req.query.fecha || new Date().toISOString().split('T')[0];
    const horario = req.query.horario;

    const filtroReservas = {
      fecha,
      estado: { $in: ['Reservada', 'En Curso'] }
    };
    if (horario) filtroReservas.horario = horario;

    const [equipos, ocupados] = await Promise.all([
      Equipo.find().sort({ id_equipo: 1 }).lean(),
      Reserva.distinct('equipo', filtroReservas)
    ]);

    const resultado = equipos.map(pc => ({
      ...pc,
      estado: pc.estado === 'mantenimiento'
        ? 'mantenimiento'
        : (ocupados.includes(pc.id_equipo) ? 'ocupado' : 'disponible')
    }));

    res.json(resultado);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener equipos' });
  }
});

// Listar reservas del usuario autenticado
app.get('/api/reservas', autenticarJWT, async (req, res) => {
  try {
    const reservas = await Reserva.find({ usuarioId: req.user.id }).sort({ createdAt: -1 });
    res.json(reservas);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener reservas' });
  }
});

// Crear reserva por fecha y horario (queda "Reservada" para cobro en Panel Operativo)
app.post('/api/reservas', autenticarJWT, async (req, res) => {
  try {
    const { equipo, fecha, horario } = req.body;
    if (!equipo || !fecha || !horario) {
      return res.status(400).json({ error: 'Debes seleccionar equipo, fecha y horario.' });
    }
    if (!HORARIOS_DISPONIBLES.includes(horario)) {
      return res.status(400).json({ error: 'Horario fuera del rango permitido.' });
    }

    const equipoDB = await Equipo.findOne({ id_equipo: equipo });
    if (!equipoDB) return res.status(404).json({ error: 'Equipo no encontrado.' });
    if (equipoDB.estado === 'mantenimiento') {
      return res.status(400).json({ error: `El equipo ${equipo} está en mantenimiento.` });
    }

    // Validar que nadie (ni otro usuario ni el panel operativo) haya reservado este PC en ese horario
    const yaOcupado = await Reserva.findOne({
      equipo,
      fecha,
      horario,
      estado: { $in: ['Reservada', 'En Curso'] }
    });
    if (yaOcupado) {
      return res.status(409).json({ error: `El ${equipo} ya está reservado u ocupado en el horario ${horario}.` });
    }

    const usuario = await Usuario.findById(req.user.id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const reserva = await Reserva.create({
      usuarioId: usuario._id,
      clienteNombre: usuario.nombre,
      equipo: equipoDB.id_equipo,
      tipo: equipoDB.tipo,
      precio: equipoDB.precio,
      fecha,
      horario,
      origen: 'web',
      estado: 'Reservada'
    });

    res.status(201).json({
      mensaje: `Reserva creada para ${equipoDB.id_equipo} el ${fecha} (${horario}). Pendiente de cobro en caja.`,
      reserva,
      saldo: usuario.saldo
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear reserva' });
  }
});

// Cancelar reserva propia (solo si aún no ha sido cobrada)
app.delete('/api/reservas/:id', autenticarJWT, async (req, res) => {
  try {
    const reserva = await Reserva.findOne({ _id: req.params.id, usuarioId: req.user.id });
    if (!reserva) return res.status(404).json({ error: 'Reserva no encontrada o no autorizada.' });
    if (reserva.estado === 'Cobrada') {
      return res.status(400).json({ error: 'No puedes cancelar una reserva que ya fue cobrada.' });
    }

    await Reserva.deleteOne({ _id: reserva._id });
    const usuario = await Usuario.findById(req.user.id).select('saldo');
    res.json({ mensaje: 'Reserva cancelada correctamente.', saldo: usuario.saldo });
  } catch (err) {
    res.status(500).json({ error: 'Error al cancelar reserva' });
  }
});

// ==========================================
// RUTAS EXCLUSIVAS DE ADMINISTRADOR / PANEL OPERATIVO
// ==========================================

app.put('/api/tarifas', autenticarJWT, soloAdmin, async (req, res) => {
  try {
    const { tarifas } = req.body;
    if (!Array.isArray(tarifas) || tarifas.some(t => !t.precio || Number(t.precio) <= 0)) {
      return res.status(400).json({ error: 'Todas las tarifas deben tener un precio mayor a $0.' });
    }

    for (const t of tarifas) {
      await Tarifa.findOneAndUpdate({ id_tarifa: t.id_tarifa }, { precio: Number(t.precio) });
    }

    const equipos = await Equipo.find();
    for (const pc of equipos) {
      const tarifaMatch = tarifas.find(t => t.descripcion.toLowerCase().includes(pc.tipo.toLowerCase()));
      if (tarifaMatch) {
        pc.precio = Number(tarifaMatch.precio);
        await pc.save();
      }
    }

    res.json({ mensaje: '¡Tarifas actualizadas y sincronizadas con los equipos en MongoDB!' });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar tarifas' });
  }
});

app.put('/api/equipos/:id_equipo/estado', autenticarJWT, soloAdmin, async (req, res) => {
  try {
    const { estado } = req.body;
    if (!['disponible', 'mantenimiento'].includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido.' });
    }

    const ocupado = await Reserva.findOne({
      equipo: req.params.id_equipo,
      estado: { $in: ['Reservada', 'En Curso'] }
    });
    if (ocupado) {
      return res.status(409).json({ error: 'No se puede cambiar el estado de un equipo con reserva activa.' });
    }

    const equipo = await Equipo.findOneAndUpdate(
      { id_equipo: req.params.id_equipo },
      { estado },
      { new: true }
    );
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado.' });

    res.json({ mensaje: `Equipo ${equipo.id_equipo} cambiado a ${equipo.estado}.`, equipo });
  } catch (err) {
    res.status(500).json({ error: 'Error al cambiar estado del equipo' });
  }
});

// Ver estado completo de la sala por fecha y horario + recaudación del día
app.get('/api/operativo/sala', autenticarJWT, soloAdmin, async (req, res) => {
  try {
    const fecha = req.query.fecha || new Date().toISOString().split('T')[0];
    const horario = req.query.horario || HORARIOS_DISPONIBLES[0];

    const [equipos, reservasHorario, cobradasHoy] = await Promise.all([
      Equipo.find().sort({ id_equipo: 1 }).lean(),
      Reserva.find({ fecha, horario, estado: { $in: ['Reservada', 'En Curso'] } }).lean(),
      Reserva.find({ fecha, estado: 'Cobrada' }).lean()
    ]);

    const sala = equipos.map(pc => {
      const reserva = reservasHorario.find(r => r.equipo === pc.id_equipo) || null;
      let estadoSala = pc.estado === 'mantenimiento' ? 'Mantenimiento' : 'Libre';
      if (reserva) estadoSala = reserva.estado; // "Reservada" o "En Curso"
      return { ...pc, estadoSala, reserva };
    });

    const totalRecaudado = cobradasHoy.reduce((acc, r) => acc + r.precio, 0);
    res.json({ fecha, horario, sala, totalRecaudado, historial: cobradasHoy });
  } catch (err) {
    res.status(500).json({ error: 'Error al cargar panel operativo' });
  }
});

// Iniciar sesión presencial desde el Panel Operativo (bloquea el PC para otros usuarios en ese horario)
app.post('/api/operativo/iniciar', autenticarJWT, soloAdmin, async (req, res) => {
  try {
    const { equipo, clienteNombre, fecha, horario } = req.body;
    if (!equipo || !fecha || !horario) {
      return res.status(400).json({ error: 'Faltan datos (equipo, fecha u horario).' });
    }

    const equipoDB = await Equipo.findOne({ id_equipo: equipo });
    if (!equipoDB) return res.status(404).json({ error: 'Equipo no encontrado.' });
    if (equipoDB.estado === 'mantenimiento') {
      return res.status(400).json({ error: 'El equipo está en mantenimiento.' });
    }

    const yaOcupado = await Reserva.findOne({
      equipo,
      fecha,
      horario,
      estado: { $in: ['Reservada', 'En Curso'] }
    });
    if (yaOcupado) {
      return res.status(409).json({ error: `El ${equipo} ya está reservado u ocupado en ${horario}.` });
    }

    const sesion = await Reserva.create({
      usuarioId: null,
      clienteNombre: clienteNombre?.trim() || 'Cliente Presencial',
      equipo: equipoDB.id_equipo,
      tipo: equipoDB.tipo,
      precio: equipoDB.precio,
      fecha,
      horario,
      origen: 'operativo',
      estado: 'En Curso'
    });

    res.status(201).json({ mensaje: `Sesión iniciada en ${equipoDB.id_equipo} (${horario}).`, reserva: sesion });
  } catch (err) {
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

// Cobrar y finalizar una reserva (web o presencial) desde el Panel Operativo
app.post('/api/operativo/cobrar/:id', autenticarJWT, soloAdmin, async (req, res) => {
  try {
    const { metodoPago } = req.body; // "saldo", "efectivo" o "tarjeta"
    const reserva = await Reserva.findById(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva no encontrada.' });
    if (reserva.estado === 'Cobrada') {
      return res.status(400).json({ error: 'Esta reserva ya fue cobrada.' });
    }

    // Si se cobra con saldo del cliente registrado, se descuenta de MongoDB
    if (metodoPago === 'saldo') {
      if (!reserva.usuarioId) {
        return res.status(400).json({ error: 'Un cliente presencial no tiene saldo registrado; cobra en efectivo o tarjeta.' });
      }
      const cliente = await Usuario.findById(reserva.usuarioId);
      if (!cliente || cliente.saldo < reserva.precio) {
        return res.status(400).json({ error: `Saldo insuficiente del cliente (tiene $${cliente ? cliente.saldo : 0}).` });
      }
      cliente.saldo -= reserva.precio;
      await cliente.save();
    }

    reserva.estado = 'Cobrada';
    reserva.metodoPago = metodoPago || 'efectivo';
    await reserva.save();

    res.json({
      mensaje: `Cobro exitoso de $${reserva.precio} (${reserva.metodoPago}) por ${reserva.equipo}. Equipo liberado.`,
      reserva
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al cobrar reserva' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`API CyberNet escuchando en http://127.0.0.1:${PORT}`);
});