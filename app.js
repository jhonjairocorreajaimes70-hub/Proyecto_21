const CLAVE = 'pomodoro';
const NOMBRES = { trabajo: 'Trabajo', corto: 'Descanso corto', largo: 'Descanso largo' };
const POR_DEFECTO = { trabajo: 25, corto: 5, largo: 15 };

const esValido = n => Number.isInteger(n) && n >= 1 && n <= 180;

// Recupera ajustes y contador; si algo está dañado, usa los valores por defecto
function leer() {
  const datos = { ajustes: { ...POR_DEFECTO }, completadas: 0 };
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    for (const tipo in POR_DEFECTO) {
      if (esValido(guardado?.ajustes?.[tipo])) datos.ajustes[tipo] = guardado.ajustes[tipo];
    }
    if (Number.isInteger(guardado?.completadas) && guardado.completadas >= 0) {
      datos.completadas = guardado.completadas;
    }
  } catch { /* se quedan los valores por defecto */ }
  return datos;
}

let intervalo = null;
let audio = null;

function sonar() {
  if (!audio) return;
  [0, 0.35, 0.7].forEach(retraso => {
    const nota = audio.createOscillator();
    nota.frequency.value = 880;
    nota.connect(audio.destination);
    nota.start(audio.currentTime + retraso);
    nota.stop(audio.currentTime + retraso + 0.2);
  });
}

if (!window.Vue) {
  document.querySelector('#sin-vue').hidden = false;
} else {
  Vue.createApp({
    data() {
      const { ajustes, completadas } = leer();
      return {
        ajustes,
        borrador: { ...ajustes },
        completadas,
        tipo: 'trabajo',
        restante: ajustes.trabajo * 60000, // milisegundos
        fin: null,
        corriendo: false,
        aviso: ''
      };
    },
    computed: {
      nombreSesion() { return NOMBRES[this.tipo]; },
      reloj() {
        const s = Math.ceil(this.restante / 1000);
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      },
      textoBoton() {
        if (this.corriendo) return 'Pausar';
        return this.restante < this.ajustes[this.tipo] * 60000 ? 'Reanudar' : 'Iniciar';
      }
    },
    methods: {
      alternar() {
        this.corriendo ? this.pausar() : this.iniciar();
      },
      iniciar() {
        // El navegador solo permite audio después de una acción del usuario
        audio ??= window.AudioContext ? new AudioContext() : null;
        audio?.resume();
        // Se guarda la hora de finalización para no atrasarse en pestañas ocultas
        this.fin = Date.now() + this.restante;
        this.corriendo = true;
        intervalo = setInterval(() => this.actualizar(), 250);
      },
      actualizar() {
        this.restante = Math.max(0, this.fin - Date.now());
        if (this.restante === 0) this.terminar();
      },
      detener() {
        clearInterval(intervalo);
        this.corriendo = false;
      },
      pausar() {
        this.restante = Math.max(0, this.fin - Date.now());
        this.detener();
      },
      reiniciar() {
        this.detener();
        this.restante = this.ajustes[this.tipo] * 60000;
      },
      cambiar(tipo) {
        this.tipo = tipo;
        this.reiniciar();
      },
      terminar() {
        sonar();
        if (this.tipo !== 'trabajo') return this.cambiar('trabajo');
        this.completadas++;
        this.guardar();
        this.cambiar(this.completadas % 4 === 0 ? 'largo' : 'corto');
      },
      saltar() { // una sesión saltada no cuenta como completada
        this.cambiar(this.tipo === 'trabajo' ? 'corto' : 'trabajo');
      },
      guardar() {
        try {
          localStorage.setItem(CLAVE, JSON.stringify({ ajustes: this.ajustes, completadas: this.completadas }));
        } catch { /* la app sigue funcionando sin guardar */ }
      },
      guardarAjustes() {
        if (!Object.values(this.borrador).every(esValido)) {
          this.aviso = 'Usa números enteros entre 1 y 180.';
          return;
        }
        this.ajustes = { ...this.borrador };
        this.guardar();
        this.reiniciar();
        this.aviso = 'Ajustes guardados.';
      }
    },
    watch: {
      reloj() { document.title = `${this.reloj} · ${this.nombreSesion}`; }
    }
  }).mount('#app');
}
