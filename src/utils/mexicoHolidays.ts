/**
 * Días de Descanso Obligatorio en México (Ley Federal del Trabajo - Artículo 74)
 * Calcula de forma automática y exacta los días feriados no laborables oficiales por ley en México.
 */

export interface MexicoHoliday {
  dateStr: string;
  name: string;
  shortName: string;
  description: string;
  isMandatoryLFT: boolean;
}

/**
 * Calcula el n-ésimo día de la semana de un mes específico (0-indexed month, 0=Domingo, 1=Lunes...)
 */
function getNthDayOfWeek(year: number, month: number, dayOfWeek: number, n: number): number {
  let count = 0;
  for (let day = 1; day <= 31; day++) {
    const d = new Date(year, month, day);
    if (d.getMonth() !== month) break;
    if (d.getDay() === dayOfWeek) {
      count++;
      if (count === n) {
        return day;
      }
    }
  }
  return 1;
}

function formatDateStr(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

/**
 * Retorna todos los días feriados oficiales de descanso obligatorio por Ley Federal del Trabajo (LFT) para un año dado.
 */
export function getMexicoHolidaysForYear(year: number): Record<string, MexicoHoliday> {
  const holidays: Record<string, MexicoHoliday> = {};

  // 1. 1 de enero: Año Nuevo
  const d1 = formatDateStr(year, 0, 1);
  holidays[d1] = {
    dateStr: d1,
    name: 'Año Nuevo',
    shortName: 'Año Nuevo',
    description: 'Día de descanso obligatorio por la Ley Federal del Trabajo (Art. 74)',
    isMandatoryLFT: true,
  };

  // 2. Primer lunes de febrero en conmemoración del 5 de febrero (Día de la Constitución)
  const febDay = getNthDayOfWeek(year, 1, 1, 1);
  const d2 = formatDateStr(year, 1, febDay);
  holidays[d2] = {
    dateStr: d2,
    name: 'Día de la Constitución Mexicana',
    shortName: 'Constitución',
    description: 'Conmemoración del 5 de febrero (Primer lunes de febrero por Art. 74 LFT)',
    isMandatoryLFT: true,
  };

  // 3. Tercer lunes de marzo en conmemoración del 21 de marzo (Natalicio de Benito Juárez)
  const marDay = getNthDayOfWeek(year, 2, 1, 3);
  const d3 = formatDateStr(year, 2, marDay);
  holidays[d3] = {
    dateStr: d3,
    name: 'Natalicio de Benito Juárez',
    shortName: 'Benito Juárez',
    description: 'Conmemoración del 21 de marzo (Tercer lunes de marzo por Art. 74 LFT)',
    isMandatoryLFT: true,
  };

  // 4. 1 de mayo: Día del Trabajo
  const d4 = formatDateStr(year, 4, 1);
  holidays[d4] = {
    dateStr: d4,
    name: 'Día del Trabajo',
    shortName: 'Día del Trabajo',
    description: 'Día de descanso obligatorio por la Ley Federal del Trabajo (Art. 74)',
    isMandatoryLFT: true,
  };

  // 5. 16 de septiembre: Día de la Independencia de México
  const d5 = formatDateStr(year, 8, 16);
  holidays[d5] = {
    dateStr: d5,
    name: 'Día de la Independencia de México',
    shortName: 'Independencia',
    description: 'Día de descanso obligatorio por la Ley Federal del Trabajo (Art. 74)',
    isMandatoryLFT: true,
  };

  // 6. Tercer lunes de noviembre en conmemoración del 20 de noviembre (Revolución Mexicana)
  const novDay = getNthDayOfWeek(year, 10, 1, 3);
  const d6 = formatDateStr(year, 10, novDay);
  holidays[d6] = {
    dateStr: d6,
    name: 'Día de la Revolución Mexicana',
    shortName: 'Revolución',
    description: 'Conmemoración del 20 de noviembre (Tercer lunes de noviembre por Art. 74 LFT)',
    isMandatoryLFT: true,
  };

  // 7. 1 de octubre de cada seis años: Transmisión del Poder Ejecutivo Federal (2024, 2030, etc.)
  if ((year - 2024) % 6 === 0) {
    const d7 = formatDateStr(year, 9, 1);
    holidays[d7] = {
      dateStr: d7,
      name: 'Transmisión del Poder Ejecutivo Federal',
      shortName: 'Cambio de Gobierno',
      description: 'Día de descanso obligatorio sexenal por Art. 74 LFT',
      isMandatoryLFT: true,
    };
  }

  // 8. 25 de diciembre: Navidad
  const d8 = formatDateStr(year, 11, 25);
  holidays[d8] = {
    dateStr: d8,
    name: 'Navidad',
    shortName: 'Navidad',
    description: 'Día de descanso obligatorio por la Ley Federal del Trabajo (Art. 74)',
    isMandatoryLFT: true,
  };

  return holidays;
}

/**
 * Consulta si una fecha específica (formato YYYY-MM-DD) es feriado oficial LFT en México
 */
export function getMexicoHoliday(dateStr: string): MexicoHoliday | null {
  if (!dateStr || dateStr.length < 10) return null;
  const year = parseInt(dateStr.slice(0, 4), 10);
  if (isNaN(year)) return null;

  const holidays = getMexicoHolidaysForYear(year);
  return holidays[dateStr] || null;
}
