/**
 * CycleCare Date & Real-Time Utilities
 * Manejo exacto de fecha y hora local del usuario en tiempo real sin desfases UTC.
 */

import { useState, useEffect } from 'react';

/**
 * Convierte un objeto Date a formato local YYYY-MM-DD
 */
export function getLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formatea una fecha YYYY-MM-DD en texto legible completo en español
 * Ejemplo: "Viernes, 16 de Octubre de 2026"
 */
export function formatFullLocalDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  
  const d = new Date(year, month, day);
  return d.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Formato de hora en tiempo real con segundos (ej. "15:52:42" o "03:52:42 p. m.")
 */
export function formatLiveClock(d: Date = new Date()): string {
  return d.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/**
 * Hook para sincronizar la aplicación en tiempo real con la hora del sistema
 * Se actualiza cada 1 segundo garantizando exactitud de reloj y cambio de día a medianoche.
 */
export function useRealTimeClock() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    // Sincronizar inmediatamente al montar
    setNow(new Date());

    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const todayStr = getLocalDateString(now);
  const timeStr = formatLiveClock(now);
  const formattedFullDate = formatFullLocalDate(todayStr);

  return {
    now,
    todayStr,
    timeStr,
    formattedFullDate,
  };
}
