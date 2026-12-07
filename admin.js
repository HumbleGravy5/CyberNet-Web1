function panelAdmin() {
  return {
    tarifas: [],
    equipos: [],
    cargando: true,
    mensajeError: '',
    mensajeTarifa: '',
    errorTarifa: false,

    getAuthHeaders() {
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      };
    },

    async init() {
      const token = localStorage.getItem('token');
      if (!token) {
        window.location.href = 'login.html';
        return;
      }

      try {
        const [respTarifas, respEquipos] = await Promise.all([
          fetch('/api/tarifas'),
          fetch('/api/equipos', { headers: this.getAuthHeaders() })
        ]);

        if (respEquipos.status === 401 || respEquipos.status === 403) {
          this.cerrarSesion();
          return;
        }

        if (!respTarifas.ok || !respEquipos.ok) {
          throw new Error('Error al cargar datos desde la API.');
        }

        this.tarifas = await respTarifas.json();
        this.equipos = await respEquipos.json();
      } catch (error) {
        console.error('Error en panelAdmin:', error);
        this.mensajeError = 'Error al conectar con la API.';
      } finally {
        this.cargando = false;
      }
    },

    async guardarTarifas() {
      const tarifaInvalida = this.tarifas.some(t => !t.precio || isNaN(t.precio) || Number(t.precio) <= 0);
      if (tarifaInvalida) {
        this.errorTarifa = true;
        this.mensajeTarifa = 'Datos inválidos: Todas las tarifas deben tener un precio mayor a $0.';
        return;
      }

      try {
        const resp = await fetch('/api/tarifas', {
          method: 'PUT',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ tarifas: this.tarifas })
        });

        const data = await resp.json();
        if (!resp.ok) {
          this.errorTarifa = true;
          this.mensajeTarifa = data.error || 'No se pudieron guardar las tarifas.';
          return;
        }

        // Recargar equipos para ver los precios actualizados en pantalla
        const respEquipos = await fetch('/api/equipos', { headers: this.getAuthHeaders() });
        if (respEquipos.ok) this.equipos = await respEquipos.json();

        this.errorTarifa = false;
        this.mensajeTarifa = data.mensaje;
      } catch (error) {
        this.errorTarifa = true;
        this.mensajeTarifa = 'Error de conexión al guardar tarifas.';
      }
    },

    async cambiarEstadoMantenimiento(pc) {
      const nuevoEstado = pc.estado === 'mantenimiento' ? 'disponible' : 'mantenimiento';
      try {
        const resp = await fetch(`/api/equipos/${pc.id_equipo}/estado`, {
          method: 'PUT',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ estado: nuevoEstado })
        });

        const data = await resp.json();
        if (resp.ok) {
          pc.estado = nuevoEstado;
        } else {
          this.mensajeError = data.error || 'No se pudo cambiar el estado.';
        }
      } catch (error) {
        this.mensajeError = 'Error de conexión al actualizar equipo.';
      }
    },

    cerrarSesion() {
      localStorage.removeItem('token');
      localStorage.removeItem('usuarioActivo');
      window.location.href = 'login.html';
    }
  };
}