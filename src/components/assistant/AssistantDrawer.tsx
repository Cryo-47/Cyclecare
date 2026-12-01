import React, { useState, useRef, useEffect } from 'react';
import { 
  CyclePrediction, 
  DailyHabits, 
  DayRecord, 
  RiskEvaluation, 
  UserProfile,
  AssistantMessage
} from '../../types';
import { AssistantEngine, AssistantContext } from '../../services/assistantEngine';
import { AssistantSyncService } from '../../services/assistantSyncService';
import { StorageService } from '../../services/storage';
import { getLocalDateString, formatFullLocalDate } from '../../utils/dateUtils';
import { 
  X, 
  Sparkles, 
  Send, 
  Zap, 
  RefreshCw, 
  Activity, 
  Calendar, 
  Download, 
  FileText, 
  History, 
  RotateCcw,
  Trash2,
  AlertTriangle,
  BookmarkPlus,
  Check
} from 'lucide-react';

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  prediction: CyclePrediction;
  todayRecord?: DayRecord;
  todayHabits?: DailyHabits;
  risks: RiskEvaluation[];
  recentRecords: Record<string, DayRecord>;
  recentHabits: Record<string, DailyHabits>;
  onSaveInsightToDay?: (date: string, insightText: string) => void;
}

const QUICK_QUESTIONS = [
  '✨ ¿Qué gana mi cuerpo en 24h y 3 días si como y duermo bien?',
  '🍕 El domingo comí mucho, ¿cómo me equilibro hoy?',
  '🌮 Hoy voy a comer pesado en una reunión, ¿qué tip me das?',
  '🥤 ¿Qué pasa si tomo 2 refrescos a la semana?',
  '🤢 Tengo cólicos, náuseas y estoy sensible hoy',
  '🧁 ¿Cómo comer mi antojo hoy sin pesadez?',
  '🛏️ ¿Qué estiramiento me calma los cólicos ahorita?',
  '☕ ¿Hasta qué hora me conviene tomar café?',
  '⚠️ ¿Cómo me afecta no cenar a tiempo?',
  '🌸 ¿Por qué me siento más cansada o emocional hoy?',
];

export const AssistantDrawer: React.FC<AssistantDrawerProps> = ({
  isOpen,
  onClose,
  profile,
  prediction,
  todayRecord,
  todayHabits,
  risks,
  recentRecords,
  recentHabits,
  onSaveInsightToDay,
}) => {
  const todayStr = getLocalDateString();
  const [activeDate, setActiveDate] = useState<string>(todayStr);
  const [chatsByDate, setChatsByDate] = useState<Record<string, AssistantMessage[]>>(() => {
    return StorageService.getAssistantChatsByDate();
  });
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [deleteTargetDate, setDeleteTargetDate] = useState<string | null>(null);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState<1 | 2>(1);
  const [savedInsightMsgIds, setSavedInsightMsgIds] = useState<Record<string, boolean>>({});

  const hasCycleStarted = prediction.hasCycleData !== false && prediction.cycleDay > 0;
  const sleepLabel = todayHabits?.sleepHours && todayHabits.sleepHours > 0 ? `${todayHabits.sleepHours}h` : 'Sin registrar';

  const defaultWelcomeMessage: AssistantMessage = {
    id: 'welcome',
    sender: 'assistant',
    text: `¡Hola ${profile.name || 'Jaqui'}! 🌸 Soy tu compañera de bienestar. Conozco tus gustos, tus hábitos diarios y tu momento actual (${hasCycleStarted ? `Día ${prediction.cycleDay} de tu ciclo` : 'ciclo aún sin iniciar'}). Cuéntame cómo te sientes o pregúntame lo que necesites: desde antojos, cólicos o alimentación, hasta cómo descansar mejor. ¿Cómo va tu día?`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    source: 'local_rules',
  };

  // Mensajes de la fecha actualmente seleccionada
  const [messages, setMessages] = useState<AssistantMessage[]>(() => {
    const saved = StorageService.getAssistantChatsByDate();
    if (saved[todayStr] && saved[todayStr].length > 0) {
      return saved[todayStr];
    }
    return [defaultWelcomeMessage];
  });

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [offlineModeOnly, setOfflineModeOnly] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Sincronización con Supabase al iniciar o abrir el asistente (local-first sin bloquear UI)
  useEffect(() => {
    let cancelled = false;

    const syncConversations = async () => {
      const remote = await AssistantSyncService.fetchConversations();
      if (cancelled || !remote || !remote.configured || !remote.tableReady) {
        return;
      }

      const localSnapshot = StorageService.getAssistantChatsByDate();
      const missingOnRemote: Record<string, AssistantMessage[]> = {};
      for (const [dStr, msgs] of Object.entries(localSnapshot)) {
        if (msgs && msgs.length > 0 && !remote.chatsByDate[dStr]) {
          missingOnRemote[dStr] = msgs;
        }
      }

      if (Object.keys(missingOnRemote).length > 0) {
        await AssistantSyncService.syncMissingConversations(missingOnRemote);
      }

      if (!cancelled) {
        const merged: Record<string, AssistantMessage[]> = { ...localSnapshot };
        for (const [dStr, remoteMsgs] of Object.entries(remote.chatsByDate)) {
          const localMsgs = localSnapshot[dStr] || [];
          // Conservar la versión con más mensajes por fecha
          merged[dStr] = remoteMsgs.length >= localMsgs.length ? remoteMsgs : localMsgs;
        }
        StorageService.saveAssistantChatsByDate(merged);
        setChatsByDate(merged);
        const activeMsgs = merged[activeDate];
        if (activeMsgs && activeMsgs.length > 0) {
          setMessages(activeMsgs);
        }
      }
    };

    void syncConversations();

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Al abrir el drawer, refrescar historial local inmediato
  useEffect(() => {
    if (isOpen) {
      const storedChats = StorageService.getAssistantChatsByDate();
      setChatsByDate(storedChats);
      const currentDayMsgs = storedChats[activeDate];
      if (currentDayMsgs && currentDayMsgs.length > 0) {
        setMessages(currentDayMsgs);
      } else if (activeDate === todayStr) {
        setMessages([defaultWelcomeMessage]);
      }
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // Cambiar a otra fecha de conversación
  const handleSelectDate = (dateStr: string) => {
    setActiveDate(dateStr);
    setShowHistoryPanel(false);
    const dayMsgs = chatsByDate[dateStr];
    if (dayMsgs && dayMsgs.length > 0) {
      setMessages(dayMsgs);
    } else if (dateStr === todayStr) {
      setMessages([defaultWelcomeMessage]);
    } else {
      setMessages([]);
    }
  };

  // Retomar una conversación anterior hoy
  const handleResumePastChatToday = (pastDate: string) => {
    const pastMsgs = chatsByDate[pastDate] || [];
    if (pastMsgs.length === 0) return;

    const resumeNotice: AssistantMessage = {
      id: `resume_${Date.now()}`,
      sender: 'assistant',
      text: `🌸 Retomando la plática del ${formatFullLocalDate(pastDate)}. Ya revisé todo lo que platicamos ese día. ¿Cómo te sientes respecto a eso hoy?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: 'local_rules',
    };

    const combinedTodayMsgs = [...(chatsByDate[todayStr] || [defaultWelcomeMessage]), ...pastMsgs.slice(1), resumeNotice];
    
    const updatedChats = {
      ...chatsByDate,
      [todayStr]: combinedTodayMsgs,
    };
    setChatsByDate(updatedChats);
    StorageService.saveAssistantChatsByDate(updatedChats);
    void AssistantSyncService.upsertConversation(todayStr, combinedTodayMsgs);

    setActiveDate(todayStr);
    setMessages(combinedTodayMsgs);
    setShowHistoryPanel(false);
  };

  const handleRequestDeleteChat = (dStr: string) => {
    setDeleteTargetDate(dStr);
    setDeleteConfirmStep(1);
  };

  const handleConfirmDeleteChat = () => {
    if (!deleteTargetDate) return;
    const nextChats = { ...chatsByDate };
    delete nextChats[deleteTargetDate];
    setChatsByDate(nextChats);
    StorageService.saveAssistantChatsByDate(nextChats);
    void AssistantSyncService.deleteConversation(deleteTargetDate);

    if (activeDate === deleteTargetDate) {
      if (deleteTargetDate === todayStr) {
        setMessages([defaultWelcomeMessage]);
      } else {
        setActiveDate(todayStr);
        setMessages(nextChats[todayStr] && nextChats[todayStr].length > 0 ? nextChats[todayStr] : [defaultWelcomeMessage]);
      }
    }

    setDeleteTargetDate(null);
    setDeleteConfirmStep(1);
  };

  // Exportar conversación actual en formato Markdown (.md)
  const handleExportMarkdown = () => {
    const formattedDate = formatFullLocalDate(activeDate);
    let md = `# 🌸 Conversación con Asistente CycleCare\n\n`;
    md += `- **Fecha:** ${formattedDate} (${activeDate})\n`;
    md += `- **Usuaria:** ${profile.name || 'Jaqui'} (23 años)\n`;
    md += `- **Día del ciclo:** ${hasCycleStarted ? `Día ${prediction.cycleDay} (${prediction.currentPhase})` : 'Sin ciclo iniciado'}\n`;
    md += `- **Horas de sueño registradas:** ${sleepLabel}\n`;
    md += `- **Total de mensajes intercambiados:** ${messages.length}\n\n`;
    md += `---\n\n## Registro de la Charla\n\n`;

    messages.forEach((msg) => {
      const isUser = msg.sender === 'user';
      const senderName = isUser ? (profile.name || 'Jaqui') : 'Asistente CycleCare 🌸';
      const icon = isUser ? '👤' : '✨';
      md += `### ${icon} ${senderName} (${msg.timestamp})\n\n`;
      md += `${msg.text}\n\n`;
      if (msg.source) {
        md += `*ℹ️ Fuente de respuesta: ${msg.source === 'local_rules' ? 'Guía rápida offline' : 'Asistente CycleCare IA'}*\n\n`;
      }
    });

    md += `---\n\n*Documento generado con amor por CycleCare - Tu compañera de bienestar hormonal y metabólico.*\n`;

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `CycleCare_Charla_${activeDate}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const context: AssistantContext = {
    profile,
    prediction,
    todayRecord,
    todayHabits,
    risks,
    recentRecords,
    recentHabits,
  };

  const activeRisksCount = risks.filter(r => !r.isInsufficientData && r.level !== 'low').length;
  const recordedDates = Object.keys(chatsByDate).sort().reverse();
  const isViewingPastDate = activeDate !== todayStr;

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading) return;

    // Si estaba viendo una fecha pasada y escribe, pasamos a hoy para que la nueva charla quede en hoy
    const targetDate = isViewingPastDate ? todayStr : activeDate;
    if (isViewingPastDate) {
      setActiveDate(todayStr);
    }

    const userMsg: AssistantMessage = {
      id: String(Date.now()),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const baseMessages = isViewingPastDate
      ? (chatsByDate[todayStr] && chatsByDate[todayStr].length > 0 ? chatsByDate[todayStr] : [defaultWelcomeMessage])
      : messages;
    const updatedWithUser = [...baseMessages, userMsg];
    setMessages(updatedWithUser);

    // Guardar de inmediato el mensaje del usuario en almacenamiento local y Supabase
    const chatsWithUser = {
      ...chatsByDate,
      [targetDate]: updatedWithUser,
    };
    setChatsByDate(chatsWithUser);
    StorageService.saveAssistantChatsByDate(chatsWithUser);
    void AssistantSyncService.upsertConversation(targetDate, updatedWithUser);

    setInputText('');
    setIsLoading(true);

    try {
      // Enviar únicamente el historial previo real (sin mensaje de bienvenida ni el prompt actual duplicado)
      const historyPayload = baseMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({
          role: m.sender,
          content: m.text,
        }));

      const result = await AssistantEngine.askAssistant(text, context, historyPayload, offlineModeOnly);

      const assistantMsg: AssistantMessage = {
        id: String(Date.now() + 1),
        sender: 'assistant',
        text: result.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        source: result.source,
      };

      const finalMessages = [...updatedWithUser, assistantMsg];
      setMessages(finalMessages);

      // Guardar en almacenamiento por fecha + sincronizar cifrado en Supabase
      const newChatsByDate = {
        ...chatsByDate,
        [targetDate]: finalMessages,
      };
      setChatsByDate(newChatsByDate);
      StorageService.saveAssistantChatsByDate(newChatsByDate);
      void AssistantSyncService.upsertConversation(targetDate, finalMessages);
    } catch (e) {
      console.error(e);
      const errorMsg: AssistantMessage = {
        id: String(Date.now() + 1),
        sender: 'assistant',
        text: 'Ocurrió un error temporal al responder. Por favor intenta de nuevo o prueba con una de las preguntas sugeridas.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        source: 'local_rules',
      };
      const finalMessages = [...updatedWithUser, errorMsg];
      setMessages(finalMessages);
      const newChatsByDate = {
        ...chatsByDate,
        [targetDate]: finalMessages,
      };
      setChatsByDate(newChatsByDate);
      StorageService.saveAssistantChatsByDate(newChatsByDate);
      void AssistantSyncService.upsertConversation(targetDate, finalMessages);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-md h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-l border-rose-100 dark:border-slate-800 animate-in slide-in-from-right duration-300">
        
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-rose-100 dark:border-slate-800 bg-rose-50/40 dark:bg-slate-800/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white font-serif-title leading-tight">
                  Tu Asistente
                </h3>
                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 shrink-0">
                  {offlineModeOnly ? 'Modo Offline' : 'IA Natural'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                {isViewingPastDate ? `Historial: ${activeDate}` : 'Acompañamiento diario personalizado'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Botón selector de fechas / historial */}
            <button
              onClick={() => setShowHistoryPanel(!showHistoryPanel)}
              className={`p-2 rounded-xl transition flex items-center gap-1 ${
                showHistoryPanel
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Ver conversaciones por fecha"
            >
              <History className="w-4 h-4" />
            </button>

            {/* Botón de exportación a Markdown (.md) */}
            <button
              onClick={handleExportMarkdown}
              disabled={messages.length <= 1}
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer"
              title="Descargar conversación en formato .md (Markdown)"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Cerrar */}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Cerrar asistente"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Panel Desplegable de Historial por Fechas */}
        {showHistoryPanel && (
          <div className="p-3.5 bg-rose-50/70 dark:bg-slate-800/90 border-b border-rose-100 dark:border-slate-800 space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-rose-500" />
                <span>Conversaciones Guardadas por Día:</span>
              </span>
              <button
                onClick={() => handleSelectDate(todayStr)}
                className={`text-[10px] font-bold px-2 py-1 rounded-lg transition ${
                  activeDate === todayStr 
                    ? 'bg-rose-600 text-white' 
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Hoy
              </button>
            </div>

            <div className="max-h-40 overflow-y-auto space-y-1.5 no-scrollbar pr-1">
              {recordedDates.length > 0 ? (
                recordedDates.map((dStr) => {
                  const isCurrent = dStr === activeDate;
                  const count = chatsByDate[dStr]?.length || 0;
                  return (
                    <div
                      key={dStr}
                      className={`p-2 rounded-xl border flex items-center justify-between text-xs transition ${
                        isCurrent
                          ? 'bg-white dark:bg-slate-900 border-rose-400 text-rose-900 dark:text-rose-200 shadow-2xs font-bold'
                          : 'bg-white/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-200'
                      }`}
                    >
                      <button
                        onClick={() => handleSelectDate(dStr)}
                        className="text-left flex-1 min-w-0"
                      >
                        <span className="block break-words font-medium leading-snug">
                          {dStr === todayStr ? '🌸 Hoy' : formatFullLocalDate(dStr)}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                          {dStr} • {count} mensaje(s)
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        {dStr !== todayStr && (
                          <button
                            onClick={() => handleResumePastChatToday(dStr)}
                            className="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-950 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 text-[10px] font-bold transition flex items-center gap-0.5 cursor-pointer"
                            title="Retomar esta plática en el día de hoy"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Retomar hoy</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRequestDeleteChat(dStr)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition cursor-pointer"
                          title="Eliminar conversación de este día"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-[11px] text-slate-400 italic py-1 text-center">
                  Aún no tienes conversaciones de días anteriores guardadas.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Banner si está viendo una fecha anterior */}
        {isViewingPastDate && (
          <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span className="text-[11px] leading-snug break-words">
              Viendo plática del <strong>{formatFullLocalDate(activeDate)}</strong>
            </span>
            <button
              onClick={() => handleResumePastChatToday(activeDate)}
              className="text-[10px] font-bold underline hover:text-amber-700 shrink-0 ml-2"
            >
              Retomar hoy
            </button>
          </div>
        )}

        {/* Context Strip (Datos del Usuario en Vivo) */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <Activity className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="leading-snug break-words">
              {hasCycleStarted ? `Día ${prediction.cycleDay} (${prediction.currentPhase})` : 'Sin ciclo iniciado'} • Sueño: {sleepLabel} • {activeRisksCount === 0 ? 'Sin alertas' : `${activeRisksCount} alerta(s)`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setOfflineModeOnly(!offlineModeOnly)}
            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg border transition shrink-0 ml-2 cursor-pointer ${
              offlineModeOnly
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-rose-600 text-white border-rose-600'
            }`}
            title="Alternar entre conversación natural con IA y respuestas rápidas offline"
          >
            {offlineModeOnly ? 'Modo Offline' : 'IA Conversacional'}
          </button>
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs sm:text-sm">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}
              >
                <div
                  className={`max-w-[88%] p-3.5 rounded-2xl leading-relaxed whitespace-pre-line ${
                    isUser
                      ? 'bg-rose-600 text-white rounded-br-xs shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-xs border border-slate-200/50 dark:border-slate-700/50'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>

                <div className="flex items-center gap-2 text-[10px] text-slate-400 px-1 flex-wrap">
                  <span>{msg.timestamp}</span>
                  {!isUser && msg.source && (
                    <span className="flex items-center gap-0.5 text-slate-400">
                      • {msg.source === 'local_rules' ? <Zap className="w-2.5 h-2.5 text-amber-500" /> : <Sparkles className="w-2.5 h-2.5 text-rose-500" />}
                      {msg.source === 'local_rules' ? 'Guía rápida offline' : 'Asistente IA'}
                    </span>
                  )}
                  {!isUser && msg.id !== 'welcome' && onSaveInsightToDay && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveInsightToDay(activeDate, msg.text);
                        setSavedInsightMsgIds((prev) => ({ ...prev, [msg.id]: true }));
                      }}
                      className={`inline-flex items-center gap-1 font-semibold transition cursor-pointer ${
                        savedInsightMsgIds[msg.id]
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500 hover:text-rose-600 dark:text-rose-400'
                      }`}
                      title="Guardar este consejo en las notas de tu día en el Calendario"
                    >
                      {savedInsightMsgIds[msg.id] ? (
                        <>
                          <Check className="w-2.5 h-2.5" />
                          <span>Guardado en tu día</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-2.5 h-2.5" />
                          <span>Anotar en mi día</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 max-w-[75%] text-slate-500 text-xs animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-500" />
              <span>Preparando la mejor recomendación para ti...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Questions Chips */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Preguntas Rápidas:
            </span>
            <button
              onClick={handleExportMarkdown}
              className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
            >
              <FileText className="w-3 h-3" />
              <span>Guardar en .md</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-[11px]">
            {QUICK_QUESTIONS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(q)}
                disabled={isLoading}
                className="whitespace-nowrap px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-rose-400 dark:hover:border-rose-500 text-slate-700 dark:text-slate-300 font-medium transition active:scale-95 shrink-0 cursor-pointer shadow-2xs"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Input Bar with Mobile Safe Area */}
        <div className="p-3 border-t border-rose-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
          <input
            type="text"
            placeholder={isViewingPastDate ? `Continuar charla hoy o escribe una duda...` : `Pregúntale lo que sientas hoy a tu compañera...`}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSendMessage();
            }}
            disabled={isLoading}
            className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() || isLoading}
            className="p-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 active:scale-95 text-white disabled:opacity-40 transition shrink-0 shadow-2xs cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

      </div>

      {/* Ventana de confirmación doble para eliminar conversación del día */}
      {deleteTargetDate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          onClick={() => {
            setDeleteTargetDate(null);
            setDeleteConfirmStep(1);
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {deleteConfirmStep === 1
                    ? '¿Eliminar esta conversación?'
                    : 'Segunda confirmación requerida'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {deleteConfirmStep === 1
                    ? `Estás por borrar toda la plática del ${formatFullLocalDate(deleteTargetDate)}.`
                    : `¿Estás completamente segura de eliminar la plática del ${deleteTargetDate}? Se borrará de tu historial y de la base de datos y no se podrá recuperar.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDeleteTargetDate(null);
                  setDeleteConfirmStep(1);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>

              {deleteConfirmStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmStep(2)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer"
                >
                  Sí, continuar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmDeleteChat}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
                >
                  Sí, eliminar definitivamente
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
