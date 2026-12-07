function registroForm() {
      return {
        nombre: '',
        email: '',
        password: '',
        repetirPassword: '',
        cargando: false,
        error: '',
        exito: '',

        async registrarUsuario() {
          this.error = '';
          this.exito = '';

          if (!this.nombre.trim() || !this.email.trim() || !this.password) {
            this.error = 'Completa todos los campos.';
            return;
          }
          if (this.password.length < 6) {
            this.error = 'La contraseña debe tener al menos 6 caracteres.';
            return;
          }
          if (this.password !== this.repetirPassword) {
            this.error = 'Las contraseñas no coinciden.';
            return;
          }

          this.cargando = true;
          try {
            const resp = await fetch('/api/registro', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                nombre: this.nombre.trim(),
                email: this.email.trim(),
                password: this.password
              })
            });

            const data = await resp.json();
            if (!resp.ok) {
              this.error = data.error || 'No se pudo completar el registro.';
              return;
            }

            this.exito = '¡Registro exitoso! Redirigiendo al inicio de sesión...';
            this.nombre = '';
            this.email = '';
            this.password = '';
            this.repetirPassword = '';

            setTimeout(() => {
              window.location.href = 'login.html';
            }, 1500);
          } catch (err) {
            this.error = 'Error de conexión con el servidor.';
          } finally {
            this.cargando = false;
          }
        }
      };
    }
  