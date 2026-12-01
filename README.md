# CycleCare — Salud Femenina & Bienestar Metabólico (PWA)

**CycleCare** es una Progressive Web App (PWA) de nivel premium y de usuario único (single-user) que fusiona el seguimiento del ciclo menstrual, fertilidad y relaciones sexuales con un **motor de predicción de riesgos metabólicos y hormonales** (resistencia a la insulina, prediabetes, SOP y fatiga suprarrenal) y un **Asistente Inteligente de Salud** ultra-eficiente diseñado para consumir el mínimo de tokens/APIs mediante una arquitectura de reglas clínicas locales prioritarias.

---

## 🌟 Características Principales

### 1. Calendario y Tracking Ginecológico (Núcleo)
- **Marcado visual intuitivo**:
  - Días de periodo con selector de intensidad de flujo (manchado / ligero / medio / abundante).
  - Intimidad y relaciones sexuales (protegidas / sin protección / orgasmo sí-no / notas).
  - Catálogo de síntomas con categorías: dolor pélvico, cólicos, dolor lumbar, hinchazón, humor, acné en mandíbula, antojos, fatiga.
  - Temperatura basal corporal (BBT) con decimales (°C) y observación del moco cervical.
- **Predicción matemática del ciclo**: Proyección automática de próximo periodo, día de ovulación y ventana fértil basada en intervalos históricos reales.
- **Historial de ciclos**: Duración histórica, variabilidad, identificación de irregularidades (<21 días o >35 días) y exportación a **CSV** (para consulta ginecológica) y **JSON** (backup completo).

### 2. Asistente Inteligente CycleCare (Bajo Consumo de Tokens)
- **Arquitectura Híbrida**:
  - **Capa 1 (Local-First Clinical Rules)**: Responde instantáneamente a preguntas de fase menstrual, alivio de cólicos, correlación sueño-antojos, micronutrientes y regularidad **sin conexión a internet y consumiendo 0 tokens**.
  - **Capa 2 (Gemini 3.8 Flash Fallback)**: Se conecta al endpoint backend `/api/assistant/chat` solo cuando la consulta del usuario requiere síntesis clínica personalizada o razonamiento abierto, inyectando el contexto de salud de forma concisa.
- **Respuestas concisas**: Máximo 3-4 frases por intervención para maximizar utilidad y claridad.

### 3. Perfil de Salud & Hábitos Circadianos
- Registro de edad, altura, peso actual y peso objetivo con cálculo de IMC.
- Monitor de sueño: Horas de descanso, hora de acostarse y despertar, y calidad percibida (1 a 5 estrellas).
- Registro diario de comidas (desayuno, almuerzo, cena, snacks) con detección de **somnolencia postprandial** (bajón de energía tras comer).
- Checklist de micro-hábitos diarios: caminatas de 10-15 min post-comida, desayuno con proteína, luz solar matutina, magnesio nocturno y reducción de pantallas.

### 4. Motor de Recomendaciones & Alertas de Riesgo
- Detección algorítmica temprana y educativa (cero alarmista):
  - **Resistencia a la Insulina**
  - **Riesgo Glucémico & Prediabetes**
  - **Síndrome de Ovario Poliquístico (SOP)**
  - **Fatiga Crónica & Eje Suprarrenal (Cortisol/Progesterona)**
- Explicación de la biología celular subyacente.
- ¿Qué pasaría si no se corrigen los hábitos? (consecuencias a 6-18 meses).
- **Plan de corrección gradual**: Alimentos a reducir amablemente vs. alimentos permitidos con moderación (para evitar la sensación de privación), ajustes de sueño y micro-hábitos.

---

## 🛠️ Estructura del Código

```
├── public/
│   ├── icon.svg                      # Logotipo vectorial CycleCare
│   ├── apple-touch-icon.png          # Icono 180x180 para iOS Safari
│   ├── pwa-192x192.png               # Icono PWA para Android/Chrome
│   ├── pwa-512x512.png               # Icono PWA alta resolución
│   └── pwa-maskable-512x512.png      # Icono maskable (15% margen seguro)
├── src/
│   ├── types/
│   │   └── index.ts                  # Interfaces TypeScript del dominio
│   ├── services/
│   │   ├── storage.ts                # Capa LocalStorage con punto de integración Supabase
│   │   ├── cycleEngine.ts            # Cálculo de periodos, fases y fertilidad
│   │   ├── riskEngine.ts             # Motor de riesgos metabólicos y planes
│   │   └── assistantEngine.ts        # Asistente de reglas locales + proxy LLM
│   ├── hooks/
│   │   ├── useCycleCare.ts           # Hook central de estado
│   │   ├── usePWAInstall.ts          # Hook de instalación PWA nativa y guía iOS
│   │   ├── useOnlineStatus.ts        # Detección de conectividad
│   │   └── useTheme.ts               # Modo oscuro y claro persistente
│   ├── components/
│   │   ├── Header.tsx                # Barra superior con estado del ciclo
│   │   ├── BottomNav.tsx             # Navegación móvil/escritorio
│   │   ├── calendar/                 # Calendario mensual y modal de registro diario
│   │   ├── habits/                   # Registro de comidas, sueño y progreso semanal
│   │   ├── risks/                    # Panel de riesgos y planes de corrección
│   │   ├── assistant/                # Drawer del Asistente CycleCare
│   │   ├── history/                  # Historial de ciclos pasados y CSV
│   │   ├── settings/                 # Perfil, copias de seguridad y docs Supabase
│   │   ├── onboarding/               # Bienvenida guiada en 3 pasos
│   │   └── common/                   # PWAInstallButton y OfflineIndicator
│   ├── App.tsx                       # Orquestador principal
│   ├── main.tsx                      # Punto de entrada React
│   └── index.css                     # Tailwind CSS v4 y variables tipográficas
├── server.ts                         # Servidor Express full-stack con proxy Gemini
└── vite.config.ts                    # Configuración de Vite con VitePWA
```

---

## 🚀 Próximos Pasos de Integración

### 1. Conexión con Supabase (Auth + Base de Datos PostgreSQL)
Todos los métodos de persistencia están centralizados en `src/services/storage.ts` marcados con `// [SUPABASE INTEGRATION POINT]`.

1. Instala el cliente de Supabase:
   ```bash
   npm install @supabase/supabase-js
   ```
2. Agrega las credenciales en `.env`:
   ```env
   VITE_SUPABASE_URL="https://tu-proyecto.supabase.co"
   VITE_SUPABASE_ANON_KEY="tu-clave-anon"
   ```
3. Ejecuta el siguiente esquema SQL en tu panel de Supabase:
   ```sql
   -- Perfil de usuario
   create table profiles (
     id uuid references auth.users primary key,
     name text,
     age integer,
     height_cm numeric,
     current_weight_kg numeric,
     target_weight_kg numeric,
     average_cycle_length integer default 28,
     average_period_length integer default 5,
     updated_at timestamp with time zone default timezone('utc'::text, now())
   );

   -- Registros de día (ciclo, flujo, intimidad, síntomas)
   create table day_records (
     id uuid default gen_random_uuid() primary key,
     user_id uuid references auth.users not null,
     date date not null,
     flow text,
     intercourse jsonb,
     symptoms jsonb default '[]'::jsonb,
     temperature numeric,
     cervical_mucus text,
     notes text,
     unique(user_id, date)
   );

   -- Hábitos diarios (sueño, comidas, agua, micro-hábitos)
   create table daily_habits (
     id uuid default gen_random_uuid() primary key,
     user_id uuid references auth.users not null,
     date date not null,
     sleep_hours numeric,
     sleep_quality integer,
     bed_time text,
     wake_time text,
     activity_level text,
     meals jsonb default '[]'::jsonb,
     cravings text[],
     completed_habits text[],
     unique(user_id, date)
   );

   -- Habilitar RLS
   alter table profiles enable row level security;
   alter table day_records enable row level security;
   alter table daily_habits enable row level security;
   ```

### 2. Despliegue en GitHub Pages
Para desplegar como sitio estático en GitHub Pages:
1. En `vite.config.ts`, agrega el `base` según el nombre de tu repositorio:
   ```ts
   base: '/nombre-de-tu-repo/',
   ```
2. Construye el proyecto:
   ```bash
   npm run build
   ```
3. Sube la carpeta `dist` a la rama `gh-pages` con GitHub Actions o `gh-pages` npm package.
4. *Nota*: La app funcionará al 100% en GitHub Pages gracias a que el asistente local de reglas clínicas opera de forma autónoma sin necesidad de backend.

### 3. Empaquetado para Tiendas de Apps con PWABuilder
1. Publica tu app en cualquier URL HTTPS pública (Cloud Run, Vercel, Netlify o GitHub Pages).
2. Entra en [PWABuilder.com](https://www.pwabuilder.com/).
3. Ingresa tu URL. CycleCare ya cumple con:
   - Manifiesto W3C con `id`, `start_url`, `standalone` y `theme_color`.
   - Iconos compatibles de 192x192, 512x512 y maskable con zona de seguridad del 15%.
   - Service worker activo con caché offline.
4. Descarga el paquete generado:
   - **Google Play Store**: Genera un archivo `.aab` (Android App Bundle).
   - **Microsoft Store**: Paquete `.msix`.
   - **iOS**: Guía de WebClip o wrapper PWA.

### 4. Cron Jobs Externos para Recordatorios y Notificaciones
Para enviar recordatorios de "Tu periodo está proyectado para dentro de 2 días" o "Recuerda registrar tu cena":
- Configura una **Supabase Edge Function** o un servicio como **Upstash QStash** / **Cron-Job.org**.
- Programa una llamada diaria que consulte `day_records` y envíe una Web Push Notification (mediante la API estándar `PushManager` del Service Worker).
