function panelOperativo() {
    return {
        equipos: [],
        historial: [],
        horarios: [],
        fechaSeleccionada: new Date().toISOString().split('T')[0],
        horarioSeleccionado: '09:00 - 10:00',
        totalRecaudado: 0,
        cargando: true,
        mensajeError: '',
        mensajeExito: '',

        getAuthHeaders() {
            return {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            };
        },

        get equiposDisponibles() {
            return this.equipos.filter(pc => pc.estadoSala === 'Libre').length;
        },

        get sesionesActivas() {
            return this.equipos.filter(pc => pc.estadoSala === 'Reservada' || pc.estadoSala === 'En Curso').length;
        },

        async init() {
            if (!localStorage.getItem('token')) {
                window.location.href = 'login.html';
                return;
            }

            try {
                const respH = await fetch('/api/horarios');
                if (respH.ok) {
                    this.horarios = await respH.json();
                    if (this.horarios.length > 0) this.horarioSeleccionado = this.horarios[0];
                }
                await this.cargarSala();
            } catch (error) {
                console.error("Error al inicializar Panel Operativo:", error);
                this.mensajeError = "Error al conectar con la API.";
            } finally {
                this.cargando = false;
            }
        },

        async cargarSala() {
            this.mensajeError = '';
            try {
                const params = new URLSearchParams({
                    fecha: this.fechaSeleccionada,
                    horario: this.horarioSeleccionado
                });
                const resp = await fetch(`/api/operativo/sala?${params}`, {
                    headers: this.getAuthHeaders()
                });

                if (resp.status === 401 || resp.status === 403) {
                    this.cerrarSesion();
                    return;
                }
                if (!resp.ok) throw new Error("Error al cargar sala.");

                const data = await resp.json();
                this.equipos = data.sala || [];
                this.totalRecaudado = data.totalRecaudado || 0;
                this.historial = data.historial || [];
            } catch (error) {
                console.error("Error cargando sala:", error);
                this.mensajeError = "No se pudo cargar el estado de la sala desde MongoDB.";
            }
        },

        async iniciarSesion(pc) {
            this.mensajeError = '';
            this.mensajeExito = '';
            const nombreCliente = prompt(
                `Ingrese el nombre del cliente presencial para ${pc.id_equipo} (${this.horarioSeleccionado}):`,
                'Cliente Presencial'
            );
            if (!nombreCliente || nombreCliente.trim() === '') return;

            try {
                const resp = await fetch('/api/operativo/iniciar', {
                    method: 'POST',
                    headers: this.getAuthHeaders(),
                    body: JSON.stringify({
                        equipo: pc.id_equipo,
                        clienteNombre: nombreCliente.trim(),
                        fecha: this.fechaSeleccionada,
                        horario: this.horarioSeleccionado
                    })
                });
                const data = await resp.json();
                if (!resp.ok) {
                    this.mensajeError = data.error || 'No se pudo iniciar la sesión.';
                    return;
                }
                this.mensajeExito = data.mensaje;
                await this.cargarSala();
            } catch (error) {
                this.mensajeError = 'Error de conexión al iniciar sesión.';
            }
        },

        async cobrarReserva(pc, metodoPago) {
            if (!pc.reserva) return;
            this.mensajeError = '';
            this.mensajeExito = '';

            try {
                const resp = await fetch(`/api/operativo/cobrar/${pc.reserva._id}`, {
                    method: 'POST',
                    headers: this.getAuthHeaders(),
                    body: JSON.stringify({ metodoPago })
                });
                const data = await resp.json();
                if (!resp.ok) {
                    this.mensajeError = data.error || 'No se pudo cobrar la reserva.';
                    return;
                }
                this.mensajeExito = data.mensaje;
                await this.cargarSala();
            } catch (error) {
                this.mensajeError = 'Error de conexión al cobrar.';
            }
        },

        cerrarSesion() {
            localStorage.removeItem('token');
            localStorage.removeItem('usuarioActivo');
            window.location.href = 'login.html';
        }
    };
}

document.addEventListener('DOMContentLoaded', () => {
    const botonMenu = document.getElementById('botonMenu');
    const menuNavegacion = document.getElementById('menuNavegacion');

    if (botonMenu && menuNavegacion) {
        botonMenu.addEventListener('click', () => {
            menuNavegacion.classList.toggle('activo');
            menuNavegacion.classList.toggle('mostrar');
            menuNavegacion.classList.toggle('active');
        });
    }
});