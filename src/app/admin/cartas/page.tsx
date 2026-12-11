'use client';

/**
 * /admin/cartas — vista de las cartas guardadas en la base de datos (Clase 3).
 * Pide el ADMIN_TOKEN, lo guarda solo en sessionStorage de esta pestaña y
 * llama a GET /api/cartas. Las cartas contienen datos de menores: por eso
 * la API exige token y esta página no cachea nada entre sesiones.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Database, KeyRound, Loader2, Search } from 'lucide-react';

interface Carta {
  id: string;
  nombre: string;
  edad?: string | number;
  ciudad?: string;
  comportamiento?: string;
  deseos: string;
  mensaje?: string;
  respuestaSanta: string;
  fuente: string;
  guardadoEn: string;
  fecha: string;
}

export default function AdminCartasPage() {
  const [token, setToken] = useState('');
  const [cartas, setCartas] = useState<Carta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [seleccionada, setSeleccionada] = useState<Carta | null>(null);

  const cargar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError(null);
    try {
      const res = await fetch('/api/cartas?limite=100', {
        headers: { 'x-admin-token': token },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'No se pudieron cargar las cartas.');
      }
      sessionStorage.setItem('santa-admin-token', token);
      setCartas(data.cartas as Carta[]);
    } catch (err) {
      setCartas(null);
      setError(err instanceof Error ? err.message : 'Error de conexión.');
    } finally {
      setCargando(false);
    }
  };

  const conGemini = cartas?.filter((c) => c.fuente === 'gemini').length ?? 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#0B1D3A] to-[#081326] text-white px-4 py-10">
      <div className="max-w-4xl mx-auto">
        <p className="mb-4">
          <Link href="/" className="text-amber-200/70 hover:text-amber-100 text-sm underline">
            ← Volver a la Correspondencia de Santa
          </Link>
        </p>

        <h1 className="text-3xl sm:text-4xl font-bold font-serif text-amber-100 flex items-center gap-3">
          <Database className="w-8 h-8 text-emerald-400" />
          Cartas guardadas en la base de datos
        </h1>
        <p className="text-amber-200/70 text-sm mt-2 max-w-2xl">
          Clase 3 del curso: aquí se ven, tal cual están en la base de datos
          (Firestore en Google Cloud o el fichero local en desarrollo), las
          cartas que ha recibido el Taller de Santa.
        </p>

        <form
          onSubmit={cargar}
          className="mt-6 flex flex-col sm:flex-row gap-2 bg-white/5 border border-white/10 rounded-xl p-3"
        >
          <label className="flex items-center gap-2 flex-1 bg-slate-900/60 border border-amber-200/20 rounded-lg px-3">
            <KeyRound className="w-4 h-4 text-christmas-gold shrink-0" />
            <span className="sr-only">Token de administrador</span>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ADMIN_TOKEN del servidor"
              className="w-full bg-transparent py-2.5 text-sm text-amber-100 placeholder-amber-200/30 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={cargando || !token}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2"
          >
            {cargando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Cargar cartas
          </button>
        </form>

        {error && (
          <p className="mt-4 p-3 rounded-lg bg-rose-950/80 border border-rose-500/50 text-rose-200 text-sm">
            ⚠️ {error}
          </p>
        )}

        {cartas && (
          <>
            <p className="mt-4 text-sm text-amber-200/70">
              {cartas.length} carta(s) en la base de datos · {conGemini} creada(s) con Gemini ·{' '}
              {cartas.length - conGemini} con la plantilla
              {cartas[0] && <> · guardadas en: <strong>{cartas[0].guardadoEn}</strong></>}
            </p>

            {cartas.length === 0 ? (
              <p className="mt-6 text-amber-200/60 text-sm">
                Todavía no hay cartas. Envía una desde la página principal y vuelve aquí.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {cartas.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSeleccionada(c)}
                      className="w-full text-left bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-4 py-3 transition"
                    >
                      <span className="font-semibold text-amber-100">🎅 {c.nombre}</span>
                      <span className="text-xs text-amber-200/50 ml-2">
                        {new Date(c.fecha).toLocaleString('es-ES')}
                      </span>
                      <span className="block text-xs text-amber-200/60 truncate mt-1">«{c.deseos}»</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {seleccionada && (
              <article className="mt-6 bg-[#132A4A] border border-christmas-gold/30 rounded-xl p-5">
                <h2 className="font-serif text-xl text-amber-100">
                  Carta de {seleccionada.nombre}
                  {seleccionada.edad ? ` (${seleccionada.edad} años)` : ''}
                  {seleccionada.ciudad ? ` · ${seleccionada.ciudad}` : ''}
                </h2>
                <p className="text-xs text-amber-200/50 mt-1">
                  ID: {seleccionada.id} · Fuente: {seleccionada.fuente} · Guardada en:{' '}
                  {seleccionada.guardadoEn}
                </p>
                <p className="text-sm text-amber-100/90 mt-3 whitespace-pre-line">
                  {seleccionada.respuestaSanta}
                </p>
              </article>
            )}
          </>
        )}
      </div>
    </main>
  );
}
