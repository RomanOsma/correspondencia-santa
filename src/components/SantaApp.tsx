'use client';

import React, { useState, useRef, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { 
  Send, 
  Sparkles, 
  Gift, 
  Heart, 
  Copy, 
  Check, 
  Printer, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  MapPin, 
  User, 
  Calendar, 
  Feather,
  Mail,
  Award,
  TreePine,
  History,
  Trash2,
  Bot
} from 'lucide-react';

interface ResponseDetails {
  listaOficial: string;
  duendeAsignado: string;
  estadoRenos: string;
  selloDigital: string;
  destinatario: string;
  ubicacion: string;
}

interface MultimediaVista {
  imagen: { mimeType: string; datosBase64: string } | null;
  audio: { mimeType: string; datosBase64: string } | null;
}

interface HistorialItem {
  id: string;
  nombre: string;
  fecha: string;
  respuesta: string;
  detalles: ResponseDetails;
  fuente?: string;
}

export const SantaApp: React.FC = () => {
  const [nombre, setNombre] = useState('');
  const [edad, setEdad] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [comportamiento, setComportamiento] = useState('Excelente');
  const [deseos, setDeseos] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [versionExtendida, setVersionExtendida] = useState(false);
  const [emailContacto, setEmailContacto] = useState('');
  const [multimedia, setMultimedia] = useState<MultimediaVista | null>(null);
  const [correoEstado, setCorreoEstado] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState<string | null>(null);
  const [detalles, setDetalles] = useState<ResponseDetails | null>(null);

  const [copied, setCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [fuente, setFuente] = useState<string | null>(null);
  const [historial, setHistorial] = useState<HistorialItem[]>([]);

  const [salud, setSalud] = useState<{ geminiConfigurado: boolean; persistencia: string } | null>(null);

  // Estado del motor de Santa (Clase 2/3): Gemini o plantilla, Firestore o local
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setSalud(d))
      .catch(() => setSalud(null));
  }, []);

  // Cargar el historial guardado en este navegador al abrir la web
  useEffect(() => {
    try {
      const raw = localStorage.getItem('cartas-santa-historial');
      if (raw) setHistorial(JSON.parse(raw) as HistorialItem[]);
    } catch {
      // Si el navegador bloquea el almacenamiento, la web sigue funcionando
    }
  }, []);

  const guardarEnHistorial = (item: HistorialItem) => {
    setHistorial((prev) => {
      const nuevo = [item, ...prev].slice(0, 20);
      try {
        localStorage.setItem('cartas-santa-historial', JSON.stringify(nuevo));
      } catch {
        // sin historial si no hay almacenamiento disponible
      }
      return nuevo;
    });
  };

  const borrarDelHistorial = (id: string) => {
    setHistorial((prev) => {
      const nuevo = prev.filter((c) => c.id !== id);
      try {
        localStorage.setItem('cartas-santa-historial', JSON.stringify(nuevo));
      } catch {
        // ignorar
      }
      return nuevo;
    });
  };

  const responseCardRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Los navegadores solo dejan sonar un AudioContext creado/reanudado con
  // un gesto del usuario (clic). Lo creamos en handleSubmit (al pulsar
  // Enviar) y lo reutilizamos al llegar la respuesta; si se crea tarde,
  // nace suspendido y no suena (era el fallo del sonido "activado").
  const ensureAudioContext = (): AudioContext | null => {
    try {
      if (!audioCtxRef.current) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        audioCtxRef.current = new Ctor();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  // Desbloqueo extra: el primer toque/tecla en la pagina crea/reanuda el
  // contexto (los eventos discretos de entrada son el gesto que Chrome
  // acepta mejor; el submit no siempre cuenta).
  useEffect(() => {
    const unlock = () => ensureAudioContext();
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, []);

  const playJingleSound = async (force = false) => {
    if (!soundEnabled && !force) return;
    try {
      const audioCtx = ensureAudioContext();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const now = audioCtx.currentTime + 0.03;
      
      const freqs = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50, 1318.51]; // C5 E5 G5 C6 G5 C6 E6: secuencia mas larga y audible
      freqs.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + index * 0.18);
        
        gain.gain.setValueAtTime(0.15, now + index * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.18 + 0.4);
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.start(now + index * 0.18);
        osc.stop(now + index * 0.18 + 0.4);
      });
    } catch (err) {
      console.warn('No se pudo reproducir el sonido de los cascabeles:', err);
    }
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#C41E3A', '#D4AF37', '#165B33', '#FFFFFF']
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError('Por favor escribe tu nombre para la carta.');
      return;
    }
    if (!deseos.trim()) {
      setError('Por favor cuéntanos tus deseos para esta Navidad.');
      return;
    }

    // Gesto del usuario (clic en Enviar): crear/reanudar el AudioContext
    // aqui, antes del await, para que los cascabeles suenen al responder.
    if (soundEnabled) ensureAudioContext();

    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/carta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          edad,
          ciudad,
          comportamiento,
          deseos,
          mensaje,
          versionExtendida,
          emailContacto: versionExtendida ? emailContacto.trim() || undefined : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Ocurrió un error al enviar la carta.');
      }

      setRespuesta(data.respuestaSanta);
      setDetalles(data.detalles);
      setFuente(data.fuente ?? null);
      setMultimedia(data.multimedia ?? null);
      setCorreoEstado(
        data.correo?.enviado
          ? 'Copia extendida enviada a tu correo.'
          : versionExtendida && emailContacto.trim() && data.correo
            ? `No se pudo enviar el correo (${data.correo.motivo ?? 'sin detalle'}). La versión extendida se muestra en pantalla.`
            : null,
      );
      guardarEnHistorial({
        id: data.idCarta || `${Date.now()}`,
        nombre,
        fecha: new Date().toLocaleString('es-ES'),
        respuesta: data.respuestaSanta,
        detalles: data.detalles,
        fuente: data.fuente,
      });
      void playJingleSound();
      triggerConfetti();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión con el Polo Norte.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!respuesta) return;
    navigator.clipboard.writeText(respuesta);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleReset = () => {
    setRespuesta(null);
    setDetalles(null);
    setError(null);
    setFuente(null);
    setMultimedia(null);
    setCorreoEstado(null);
  };

  return (
    <div className="relative min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col justify-between z-20">
      
      {/* Header section */}
      <header className="text-center mb-8">
        <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-christmas-gold/20 border border-christmas-gold/40 text-christmas-gold text-xs sm:text-sm font-medium mb-3 backdrop-blur-md">
          <Sparkles className="w-4 h-4 text-christmas-gold animate-pulse" />
          <span>Correspondencia Oficial del Taller de Papá Noel</span>
          <Sparkles className="w-4 h-4 text-christmas-gold animate-pulse" />
        </div>
        
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-amber-100 font-serif drop-shadow-lg flex items-center justify-center gap-3">
          <TreePine className="w-8 h-8 sm:w-10 sm:h-10 text-emerald-400 inline-block" />
          <span>La Correspondencia de Santa</span>
          <TreePine className="w-8 h-8 sm:w-10 sm:h-10 text-emerald-400 inline-block" />
        </h1>
        
        <p className="mt-2 text-base sm:text-lg text-amber-200/80 max-w-2xl mx-auto font-light">
          Escribe tu carta mágica a Santa Claus y recibe al instante tu respuesta firmada desde el Polo Norte.
        </p>

        {/* Audio control button */}
        <button
          type="button"
          onClick={() => {
            if (!soundEnabled) {
              ensureAudioContext();
              setSoundEnabled(true);
              // Pitido/prueba inmediata al activar: si se oye esto, el
              // navegador y el dispositivo de audio estan bien.
              void playJingleSound(true);
            } else {
              setSoundEnabled(false);
            }
          }}
          className="mt-3 inline-flex items-center gap-2 text-xs text-amber-200/70 hover:text-amber-100 bg-white/5 hover:bg-white/10 px-3 py-1 rounded-full border border-white/10 transition"
        >
          {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-rose-400" />}
          <span>{soundEnabled ? 'Sonido activado' : 'Sonido silenciado'}</span>
        </button>

        {/* Estado del motor (visible para comprobar Clase 2 y Clase 3) */}
        {salud && (
          <p className="mt-2 text-[11px] text-amber-200/50">
            Motor de Santa:{' '}
            <span className={salud.geminiConfigurado ? 'text-emerald-300 font-semibold' : 'text-amber-200/80 font-semibold'}>
              {salud.geminiConfigurado ? 'Gemini conectado 🤖' : 'plantilla del Taller (sin clave de Gemini)'}
            </span>
            {' · '}Cartas guardadas en: <span className="text-amber-200/80 font-semibold">{salud.persistencia}</span>
            {' · '}
            <a href="/admin/cartas" className="underline hover:text-amber-100">ver cartas guardadas</a>
          </p>
        )}
      </header>

      {/* Main 2-panel grid */}
      <main className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start mb-12">
        
        {/* Left Panel: Letter Form */}
        <section className="bg-[#132A4A]/90 backdrop-blur-md rounded-2xl p-6 sm:p-8 border-2 border-christmas-gold/30 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-christmas-red/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-christmas-gold/20">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-christmas-red rounded-xl text-white shadow-md">
                <Feather className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-serif font-bold text-amber-100">Redacta tu Carta</h2>
                <p className="text-xs text-amber-200/60">Enviada directamente al buzón del Polo Norte</p>
              </div>
            </div>
            <span className="text-2xl">✉️</span>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-sm flex items-start gap-3">
              <span className="text-lg">⚠️</span>
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-christmas-gold" /> Tu Nombre *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Ej. Mateo, Sofía, Lucas"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900/60 border border-amber-200/20 text-amber-100 placeholder-amber-200/30 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-christmas-gold" /> Edad
                </label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  placeholder="Ej. 8"
                  value={edad}
                  onChange={(e) => setEdad(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900/60 border border-amber-200/20 text-amber-100 placeholder-amber-200/30 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-christmas-gold" /> Ciudad o País
                </label>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Ej. Madrid, México DF, Bogotá"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900/60 border border-amber-200/20 text-amber-100 placeholder-amber-200/30 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-christmas-gold" /> ¿Cómo te portaste?
                </label>
                <select
                  value={comportamiento}
                  onChange={(e) => setComportamiento(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900/80 border border-amber-200/20 text-amber-100 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm cursor-pointer"
                >
                  <option value="Excelente">🌟 Excelente (¡Súper bien!)</option>
                  <option value="Muy Bueno">✨ Muy Bueno</option>
                  <option value="Bueno">😊 Bueno</option>
                  <option value="En Proceso de Mejora">🌱 En proceso de mejora</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-christmas-gold" /> Mis Deseos de Navidad *
              </label>
              <textarea
                required
                rows={3}
                maxLength={500}
                placeholder="¿Qué juguetes, libros, deseos o alegrías te gustaría pedir este año?"
                value={deseos}
                onChange={(e) => setDeseos(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900/60 border border-amber-200/20 text-amber-100 placeholder-amber-200/30 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm resize-none"
              />
              <p className="text-right text-[11px] text-amber-200/40 mt-1">{deseos.length}/500</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-christmas-gold" /> Mensaje Especial para Santa (Opcional)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                placeholder="Un mensaje cariñoso, preguntas sobre los renos o sugerencias de galletas..."
                value={mensaje}
                onChange={(e) => setMensaje(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900/60 border border-amber-200/20 text-amber-100 placeholder-amber-200/30 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm resize-none"
              />
            </div>

            <div className="rounded-xl bg-white/5 border border-amber-200/20 p-4 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={versionExtendida}
                  onChange={(e) => setVersionExtendida(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-amber-400"
                />
                <span className="text-sm text-amber-100">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-christmas-gold" /> Versión extendida: imagen del regalo + carta en audio
                  </span>
                  <span className="block text-xs text-amber-200/60 mt-1">
                    Santa generará una ilustración de tu deseo y leerá la carta en voz alta. Tarda un poco más.
                  </span>
                </span>
              </label>
              {versionExtendida && (
                <div>
                  <label className="block text-xs font-semibold text-amber-200 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-christmas-gold" /> Correo de un adulto (opcional)
                  </label>
                  <input
                    type="email"
                    maxLength={254}
                    placeholder="nombre@ejemplo.com"
                    value={emailContacto}
                    onChange={(e) => setEmailContacto(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-900/60 border border-amber-200/20 text-amber-100 placeholder-amber-200/30 focus:outline-none focus:border-christmas-gold focus:ring-1 focus:ring-christmas-gold transition text-sm"
                  />
                  <p className="text-[11px] text-amber-200/50 mt-1">
                    Solo se usa para enviarte esta versión extendida; no se guarda en la carta.
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-christmas-red to-christmas-darkred hover:from-red-600 hover:to-christmas-red text-white font-semibold shadow-lg shadow-christmas-red/30 hover:shadow-christmas-red/50 transition duration-200 flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed text-base tracking-wide"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>{versionExtendida ? 'Creando imagen y audio de Santa...' : 'Viajando al Polo Norte...'}</span>
                </>
              ) : (
                <>
                  <Send className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  <span>Enviar Carta a Santa Claus</span>
                </>
              )}
            </button>
          </form>
        </section>


        {/* Right Panel: Envelope / Santa's Reply */}
        <section className="min-h-[500px] flex flex-col justify-center">
          
          {!respuesta && !loading && (
            <div className="bg-[#132A4A]/60 backdrop-blur-sm rounded-2xl p-8 border-2 border-dashed border-christmas-gold/30 text-center flex flex-col items-center justify-center min-h-[480px]">
              <div className="w-20 h-20 rounded-full bg-christmas-gold/10 border border-christmas-gold/30 flex items-center justify-center text-4xl mb-4 gold-glow">
                📮
              </div>
              <h3 className="text-2xl font-serif font-bold text-amber-100 mb-2">Buzón de Respuestas Mágicas</h3>
              <p className="text-amber-200/70 max-w-md text-sm leading-relaxed mb-6">
                Completa tu carta en el panel izquierdo y pulsa en enviar. En breves instantes recibirás la respuesta directa desde el Polo Norte.
              </p>
              
              <div className="grid grid-cols-2 gap-3 w-full max-w-xs text-xs text-amber-200/60">
                <div className="p-3 bg-white/5 rounded-lg border border-white/5 flex items-center gap-2">
                  <span>📜</span>
                  <span>Sello de Autenticidad</span>
                </div>
                <div className="p-3 bg-white/5 rounded-lg border border-white/5 flex items-center gap-2">
                  <span>🧝‍♂️</span>
                  <span>Revisado por Duendes</span>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="bg-[#132A4A]/80 backdrop-blur-md rounded-2xl p-8 border-2 border-christmas-gold/40 text-center flex flex-col items-center justify-center min-h-[480px]">
              <div className="text-6xl mb-6 animate-bounce">🛷✨</div>
              <h3 className="text-2xl font-serif font-bold text-amber-100 mb-2 animate-pulse">
                Procesando Carta en el Taller de Santa...
              </h3>
              <p className="text-amber-200/70 text-sm max-w-sm">
                Los renos están verificando el clima del Polo Norte y Santa está preparando su pluma estilográfica.
              </p>
            </div>
          )}

          {respuesta && (
            <div className="relative">
              
              {/* Parchment response sheet */}
              <div 
                ref={responseCardRef}
                className="parchment-bg text-stone-900 rounded-2xl p-6 sm:p-8 relative shadow-2xl border-4 border-[#8B4513]/40 print:shadow-none print:border-none"
              >
                {/* Stamp / Header Info */}
                <div className="flex justify-between items-start border-b-2 border-stone-800/20 pb-4 mb-6">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-red-800 uppercase tracking-widest bg-red-100/80 px-2.5 py-1 rounded border border-red-300 mb-1">
                      <Mail className="w-3.5 h-3.5" /> Polo Norte - Correo Oficial
                    </div>
                    <p className="text-xs text-stone-600 font-serif">
                      Para: <span className="font-bold text-stone-800">{detalles?.destinatario}</span> ({detalles?.ubicacion})
                    </p>
                    {fuente && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold mt-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <Bot className="w-3 h-3" />
                        {fuente === 'gemini' ? 'Respuesta creada con IA (Gemini)' : 'Respuesta mágica del Taller'}
                      </span>
                    )}
                  </div>

                  {/* Red Wax Seal */}
                  <div className="w-14 h-14 rounded-full bg-red-700 text-amber-200 flex flex-col items-center justify-center shadow-lg border-2 border-amber-400/60 transform rotate-6 select-none shrink-0">
                    <span className="text-[10px] uppercase tracking-tighter font-bold">SANTA</span>
                    <span className="text-lg leading-none">🎅</span>
                  </div>
                </div>

                {/* Letter Body */}
                <div className="prose prose-stone max-w-none text-stone-800 font-serif leading-relaxed text-sm sm:text-base whitespace-pre-line mb-6 custom-scrollbar max-h-[380px] overflow-y-auto pr-2">
                  {respuesta}
                </div>

                {/* Version extendida: ilustracion y audio generados */}
                {multimedia && (multimedia.imagen || multimedia.audio) && (
                  <div className="mb-6 space-y-4 print:hidden">
                    {multimedia.imagen && (
                      <figure>
                        <img
                          src={`data:${multimedia.imagen.mimeType};base64,${multimedia.imagen.datosBase64}`}
                          alt="Ilustración del regalo deseado, generada por IA"
                          className="w-full rounded-xl border border-stone-700/20 shadow"
                        />
                        <figcaption className="text-[11px] text-stone-600 font-serif mt-1">
                          Ilustración de tu deseo, generada por IA en el Taller de Santa.
                        </figcaption>
                      </figure>
                    )}
                    {multimedia.audio && (
                      <div>
                        <p className="text-xs font-bold text-stone-800 font-serif mb-1.5">
                          🎧 Escucha la carta leída por Santa:
                        </p>
                        <audio
                          controls
                          src={`data:${multimedia.audio.mimeType};base64,${multimedia.audio.datosBase64}`}
                          className="w-full"
                        />
                      </div>
                    )}
                    {correoEstado && (
                      <p className="text-[11px] text-stone-600 font-serif italic">{correoEstado}</p>
                    )}
                  </div>
                )}

                {/* Details Footer */}
                {detalles && (
                  <div className="mt-6 pt-4 border-t-2 border-dashed border-stone-800/20 text-xs text-stone-700 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-amber-50/50 p-3 rounded-lg">
                    <div>
                      <span className="font-bold text-stone-900">Estatus:</span> {detalles.listaOficial}
                    </div>
                    <div>
                      <span className="font-bold text-stone-900">Duende:</span> {detalles.duendeAsignado}
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-bold text-stone-900">Estado de Renos:</span> {detalles.estadoRenos}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-[#132A4A]/80 p-3 rounded-xl border border-christmas-gold/20 print:hidden">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-100 text-xs font-medium transition"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? '¡Copiado!' : 'Copiar Carta'}</span>
                </button>

                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-100 text-xs font-medium transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir / PDF</span>
                </button>

                <button
                  onClick={handleReset}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-christmas-gold/20 hover:bg-christmas-gold/30 text-christmas-gold text-xs font-semibold transition ml-auto"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Enviar otra carta</span>
                </button>
              </div>

            </div>
          )}

        </section>

      </main>

      {/* Historial guardado en este navegador */}
      {historial.length > 0 && (
        <section className="mb-10 bg-[#132A4A]/80 backdrop-blur-md rounded-2xl p-6 border border-christmas-gold/25 print:hidden">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-5 h-5 text-christmas-gold" />
            <h2 className="text-xl font-serif font-bold text-amber-100">Tus cartas anteriores</h2>
            <span className="text-xs text-amber-200/50 ml-auto">Guardadas en este navegador</span>
          </div>
          <ul className="space-y-2">
            {historial.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                <span className="text-sm text-amber-100 font-medium">🎅 Para {c.nombre}</span>
                <span className="text-[11px] text-amber-200/50">{c.fecha}</span>
                {c.fuente === 'gemini' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                    <Bot className="w-3 h-3" /> IA
                  </span>
                )}
                <span className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { setRespuesta(c.respuesta); setDetalles(c.detalles); setFuente(c.fuente ?? null); setMultimedia(null); setCorreoEstado(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-amber-100 text-xs transition"
                  >
                    Ver respuesta
                  </button>
                  <button
                    type="button"
                    aria-label="Borrar carta del historial"
                    onClick={() => borrarDelHistorial(c.id)}
                    className="p-1.5 rounded-md bg-white/5 hover:bg-rose-500/30 text-amber-200/70 hover:text-rose-200 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Footer */}
      <footer className="text-center py-4 border-t border-christmas-gold/20 text-xs text-amber-200/50 font-light flex flex-col sm:flex-row items-center justify-between gap-2">
        <p>© {new Date().getFullYear()} La Correspondencia de Santa Claus. Hecho con magia navideña, Next.js y Tailwind CSS.</p>
        <p className="italic">¡Feliz Navidad a todos!</p>
      </footer>

    </div>
  );
};
