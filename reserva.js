function panelReserva() {
  return {
    usuario: { nombre: "Cargando...", saldo: 0 },
    equipos: [],
    misReservas: [],
    horarios: [],
    fechaSeleccionada: new Date().toISOString().split('T')[0],
    horarioSeleccionado: '18:00 - 19:00',
    cargando: true,
    mensajeError: '',
    mensajeReserva: '',
    esErrorReserva: false,
    busqueda: '',

    formRecarga: {
      monto: '', metodo: '', mensaje: '', esError: false, cargando: false
    },

    getAuthHeaders() {
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      };
    },

    get equiposFiltrados() {
      if (this.busqueda.trim() === '') return this.equipos;
      const termino = this.busqueda.toLowerCase();
      return this.equipos.filter(pc =>
        pc.id_equipo.toLowerCase().includes(termino) ||
        pc.tipo.toLowerCase().includes(termino) ||
        pc.estado.toLowerCase().includes(termino)
      );
    },

    async init() {
      if (!localStorage.getItem('token')) {
        window.location.href = 'login.html';
        return;
      }

      try {
        const [respPerfil, respReservas, respHorarios] = await Promise.all([
          fetch('/api/perfil', { headers: this.getAuthHeaders() }),
          fetch('/api/reservas', { headers: this.getAuthHeaders() }),
          fetch('/api/horarios')
        ]);

        if (respPerfil.status === 401) {
          this.cerrarSesion();
          return;
        }

        this.usuario = await respPerfil.json();
        if (respReservas.ok) this.misReservas = await respReservas.json();
        if (respHorarios.ok) {
          this.horarios = await respHorarios.json();
          if (this.horarios.length > 0) this.horarioSeleccionado = this.horarios[0];
        }

        await this.cargarEquipos();
      } catch (err) {
        this.mensajeError = 'No se pudieron cargar los datos. Verifica tu conexión con la API.';
      } finally {
        this.cargando = false;
      }
    },

    async cargarEquipos() {
      const params = new URLSearchParams({
        fecha: this.fechaSeleccionada,
        horario: this.horarioSeleccionado
      });
      const resp = await fetch(`/api/equipos?${params}`, { headers: this.getAuthHeaders() });
      if (resp.ok) this.equipos = await resp.json();
    },

    async procesarRecarga() {
      if (!this.formRecarga.monto || this.formRecarga.monto < 1000 || this.formRecarga.metodo === '') {
        this.formRecarga.esError = true;
        this.formRecarga.mensaje = 'Ingresa un monto mínimo de $1000 y selecciona un método de pago.';
        return;
      }

      this.formRecarga.cargando = true;
      try {
        const resp = await fetch('/api/saldo/recargar', {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            monto: Number(this.formRecarga.monto),
            metodo: this.formRecarga.metodo
          })
        });
        const data = await resp.json();
        if (!resp.ok) {
          this.formRecarga.esError = true;
          this.formRecarga.mensaje = data.error || 'Error al recargar.';
          return;
        }
        this.usuario.saldo = data.saldo;
        this.formRecarga.esError = false;
        this.formRecarga.mensaje = data.mensaje;
        this.formRecarga.monto = '';
        this.formRecarga.metodo = '';
      } finally {
        this.formRecarga.cargando = false;
      }
    },

    async reservar(pc) {
      this.mensajeReserva = '';
      try {
        const resp = await fetch('/api/reservas', {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            equipo: pc.id_equipo,
            fecha: this.fechaSeleccionada,
            horario: this.horarioSeleccionado
          })
        });

        const data = await resp.json();
        if (!resp.ok) {
          this.esErrorReserva = true;
          this.mensajeReserva = data.error || 'No se pudo realizar la reserva.';
          return;
        }

        this.misReservas.unshift(data.reserva);
        pc.estado = 'ocupado';
        this.esErrorReserva = false;
        this.mensajeReserva = data.mensaje;
      } catch (err) {
        this.esErrorReserva = true;
        this.mensajeReserva = 'Error de conexión al reservar.';
      }
    },

    async cancelarReserva(id) {
      const resp = await fetch(`/api/reservas/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
      const data = await resp.json();
      if (resp.ok) {
        this.misReservas = this.misReservas.filter(r => r._id !== id);
        await this.cargarEquipos();
        this.esErrorReserva = false;
        this.mensajeReserva = data.mensaje;
      } else {
        this.esErrorReserva = true;
        this.mensajeReserva = data.error || 'No se pudo cancelar.';
      }
    },

    cerrarSesion() {
      localStorage.removeItem('token');
      localStorage.removeItem('usuarioActivo');
      window.location.href = 'login.html';
    }
  };
}