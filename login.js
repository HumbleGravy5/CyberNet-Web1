function loginForm() {
  return {
    inputEmail: '',
    inputPassword: '',
    cargando: false,
    error: '',
    exito: '',

    async iniciarSesion() {
      this.error = '';
      this.exito = '';

      if (!this.inputEmail.trim() || !this.inputPassword) {
        this.error = 'Ingresa tu correo y contraseña.';
        return;
      }

      this.cargando = true;
      try {
        const resp = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: this.inputEmail.trim(),
            password: this.inputPassword
          })
        });

        const data = await resp.json();

        if (!resp.ok) {
          this.error = data.error || 'Credenciales incorrectas.';
          return;
        }

        // Guardar JWT y datos básicos del usuario
        localStorage.setItem('token', data.token);
        localStorage.setItem('usuarioActivo', JSON.stringify(data.usuario));

        this.exito = `¡Bienvenido, ${data.usuario.nombre}! Redirigiendo...`;

        setTimeout(() => {
          if (data.usuario.rol === 'administrador' || data.usuario.rol === 'cajero') {
            window.location.href = 'paneldecontrol.html';
          } else {
            window.location.href = 'reserva.html';
          }
        }, 800);

      } catch (err) {
        console.error('Error en login:', err);
        this.error = 'Error de conexión con la API.';
      } finally {
        this.cargando = false;
      }
    }
  };
}