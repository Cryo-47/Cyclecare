import React from 'react';
import gluteBridgeImg from '../../assets/images/exercise_glute_bridge_1795636301852.jpg';
import squatLungeImg from '../../assets/images/exercise_squat_lunge_1795636301740.jpg';
import quadrupedCoreImg from '../../assets/images/exercise_quadruped_core_1795636302127.jpg';
import upperPlankImg from '../../assets/images/exercise_upper_plank_1795636302403.jpg';
import restorativeYogaImg from '../../assets/images/exercise_restorative_yoga_1795636303428.jpg';
import sidePilatesImg from '../../assets/images/exercise_side_pilates_1795637763865.jpg';
import lungeStanceImg from '../../assets/images/exercise_lunge_stance_1795637766183.jpg';
import chairTricepsImg from '../../assets/images/exercise_chair_triceps_1795637766781.jpg';
import absMatImg from '../../assets/images/exercise_abs_mat_1795637767091.jpg';
import legsWallImg from '../../assets/images/exercise_legs_wall_1795637767452.jpg';

interface ExercisePoseIllustrationProps {
  exerciseId: string;
  exerciseName?: string;
  className?: string;
}

interface ExerciseVisualPreset {
  src: string;
  alt: string;
  cue: string;
}

const EXERCISE_VISUAL_MAP: Record<string, ExerciseVisualPreset> = {
  // === FASE MENSTRUAL (14 ejercicios) ===
  m1_balasana: {
    src: restorativeYogaImg,
    alt: 'Postura del Niño (Balasana) con cojín para descanso lumbar',
    cue: 'Pecho y frente sobre cojín · Caderas relajadas hacia talones',
  },
  m1_diaphragmatic_breath: {
    src: restorativeYogaImg,
    alt: 'Respiración pélvica diafragmática acostada con rodillas dobladas',
    cue: 'Manos en bajo vientre · Inhala suave 4 seg y exhala largo 6 seg',
  },
  m2_cat_cow: {
    src: quadrupedCoreImg,
    alt: 'Gato - Vaca en cuatro apoyos sobre tapete',
    cue: 'Manos bajo hombros · Moviliza la pelvis suave al respirar',
  },
  m2_knee_to_chest: {
    src: absMatImg,
    alt: 'Rodillas al pecho acostada con balanceo suave lumbar',
    cue: 'Abraza suavemente las rodillas · Espalda baja pegada al tapete',
  },
  m3_viparita: {
    src: legsWallImg,
    alt: 'Piernas elevadas contra la pared para drenaje pélvico y descanso',
    cue: 'Piernas elevadas contra pared · Hombros y rostro relajados',
  },
  m3_ankle_pumps: {
    src: legsWallImg,
    alt: 'Bombeo y círculos de tobillo con piernas apoyadas en pared',
    cue: 'Flexiona y apunta pies lento 10 veces · Activa retorno venoso',
  },
  m4_pelvic_tilt: {
    src: gluteBridgeImg,
    alt: 'Basculación pélvica boca arriba con abdomen profundo',
    cue: 'Rodillas dobladas · Pega la zona lumbar al suelo al exhalar',
  },
  m4_dead_bug_soft: {
    src: absMatImg,
    alt: 'Bicho muerto suave boca arriba para abdomen profundo sin presión',
    cue: 'Espalda pegada al tapete · Alterna bajar un talón lento sin arquear',
  },
  m5_butterfly_stretch: {
    src: restorativeYogaImg,
    alt: 'Apertura suave de caderas y aductores en tapete',
    cue: 'Plantas de los pies juntas · Rodillas caen suaves sin forzar',
  },
  m5_seated_straddle: {
    src: restorativeYogaImg,
    alt: 'Estiramiento sentado de aductores y espalda relajada',
    cue: 'Piernas abiertas cómodas · Inclina torso suave sin redondear hombros',
  },
  m6_glute_squeeze: {
    src: gluteBridgeImg,
    alt: 'Activación suave de glúteos y aductores con cojín',
    cue: 'Presiona cojín entre rodillas 3 seg activando glúteos',
  },
  m6_clam_soft: {
    src: sidePilatesImg,
    alt: 'Apertura lateral suave de cadera acostada de costado',
    cue: 'Talones juntos de lado · Abre rodilla suave sin girar la pelvis',
  },
  m7_scapular_wall: {
    src: upperPlankImg,
    alt: 'Ángeles en pared para espalda alta, postura y brazos',
    cue: 'Espalda apoyada · Desliza brazos arriba en Y sin encoger hombros',
  },
  m7_wall_push_soft: {
    src: upperPlankImg,
    alt: 'Flexión suave en pared para activar pecho y brazos',
    cue: 'Manos en pared al ancho de hombros · Cuerpo en línea recta',
  },

  // === FASE FOLICULAR (14 ejercicios) ===
  f1_chair_squats: {
    src: squatLungeImg,
    alt: 'Sentadillas guiadas con silla manteniendo torso erguido',
    cue: 'Cadera atrás hasta rozar silla 1 seg · Sube por los talones',
  },
  f1_glute_kickback_stand: {
    src: lungeStanceImg,
    alt: 'Patada trasera de glúteo de pie con apoyo en silla',
    cue: 'Torso estable apoyado en respaldo · Lleva pierna recta atrás apretando glúteo',
  },
  f2_incline_pushups: {
    src: upperPlankImg,
    alt: 'Flexiones inclinadas en mesa o pared para brazos',
    cue: 'Cuerpo en línea recta · Codos bajan a 45° cerca del torso',
  },
  f2_plank_shoulder_hold: {
    src: upperPlankImg,
    alt: 'Plancha alta firme sobre tapete para abdomen y brazos',
    cue: 'Manos bajo hombros · Glúteos y abdomen firmes sin hundir cintura',
  },
  f3_glute_bridge: {
    src: gluteBridgeImg,
    alt: 'Puente de glúteos con pausa arriba en tapete',
    cue: 'Empuja desde los talones · Rampa recta de rodillas a hombros',
  },
  f3_frog_pumps: {
    src: gluteBridgeImg,
    alt: 'Bombeo rana de glúteos con plantas juntas en tapete',
    cue: 'Plantas juntas y rodillas abiertas · Sube cadera apretando glúteos',
  },
  f4_fire_hydrant: {
    src: quadrupedCoreImg,
    alt: 'Patada lateral hidrante para glúteo medio',
    cue: 'Cuatro apoyos firmes · Abre rodilla a 90° sin rotar cadera',
  },
  f4_side_leg_raise: {
    src: sidePilatesImg,
    alt: 'Elevación lateral de pierna extendida para cadera y glúteo medio',
    cue: 'De costado con cuerpo alineado · Eleva pierna recta 45° con control',
  },
  f5_sumo_squat: {
    src: squatLungeImg,
    alt: 'Sentadilla sumo amplia para aductores y glúteos',
    cue: 'Pies abiertos 45° · Baja vertical abriendo rodillas hacia afuera',
  },
  f5_reverse_lunge: {
    src: lungeStanceImg,
    alt: 'Zancada hacia atrás controlada para glúteos y muslos',
    cue: 'Paso amplio atrás · Rodilla delantera firme sobre el tobillo',
  },
  f6_bird_dog: {
    src: quadrupedCoreImg,
    alt: 'Pájaro - Perro cruzado para cintura y glúteos',
    cue: 'Extiende brazo y pierna contrarios largos · Espalda plana',
  },
  f6_plank_hip_dips: {
    src: upperPlankImg,
    alt: 'Giros suaves de cadera en plancha baja para cintura',
    cue: 'En plancha sobre antebrazos · Baja cadera suave a cada lado',
  },
  f7_tricep_dips: {
    src: chairTricepsImg,
    alt: 'Fondos de tríceps en silla firme para brazos',
    cue: 'Codos apuntan atrás · Espalda cerca del borde de la silla',
  },
  f7_arm_circles_tone: {
    src: chairTricepsImg,
    alt: 'Pulsos y círculos tónicos para brazos y hombros definidos',
    cue: 'Brazos extendidos en cruz · Hombros abajo haciendo círculos firmes',
  },

  // === FASE OVULATORIA (14 ejercicios) ===
  o1_home_hiit: {
    src: squatLungeImg,
    alt: 'Circuito dinámico de piernas y cardio sin saltos',
    cue: 'Paso ágil sin impacto · Abdomen firme y aterrizaje suave',
  },
  o1_squat_side_kick: {
    src: lungeStanceImg,
    alt: 'Sentadilla combinada con elevación lateral de pierna',
    cue: 'Baja a sentadilla y al subir patea controlado hacia un costado',
  },
  o2_walking_lunges: {
    src: lungeStanceImg,
    alt: 'Zancadas estables para glúteo y cuádriceps',
    cue: 'Ambas rodillas dobladas a 90° · Torso erguido al frente',
  },
  o2_split_squat_pulse: {
    src: lungeStanceImg,
    alt: 'Pulsos cortos en postura de zancada fija',
    cue: 'Mantén postura de zancada · Rebote suave de 3 cm sin despegar pie',
  },
  o3_shoulder_taps: {
    src: upperPlankImg,
    alt: 'Plancha alta con toques de hombro alternados',
    cue: 'Cadera firme sin balancear · Toca el hombro opuesto con control',
  },
  o3_commando_plank_knee: {
    src: upperPlankImg,
    alt: 'Plancha dinámica alternando antebrazos y manos con control',
    cue: 'Apoya antebrazo, antebrazo, mano, mano · Abdomen firme al centro',
  },
  o4_donkey_kicks: {
    src: quadrupedCoreImg,
    alt: 'Patada de glúteo hacia arriba en cuatro puntos',
    cue: 'Rodilla doblada a 90° · Empuja el talón hacia el techo',
  },
  o4_rainbow_kicks: {
    src: quadrupedCoreImg,
    alt: 'Arcoíris de glúteo con pierna extendida en cuatro puntos',
    cue: 'Dibuja un arco amplio detrás cruzando suave de lado a lado',
  },
  o5_curtsy_lunge: {
    src: lungeStanceImg,
    alt: 'Zancada cruzada de reverencia para glúteo medio',
    cue: 'Cruza pierna atrás en diagonal · Rodilla frontal alineada',
  },
  o5_sumo_pulses: {
    src: squatLungeImg,
    alt: 'Pulsos profundos en sentadilla sumo para aductores',
    cue: 'Sostén abajo en sumo · Haz 3 pulsos suaves antes de subir',
  },
  o6_bicycle_crunch: {
    src: absMatImg,
    alt: 'Abdominales bicicleta en ritmo lento para cintura',
    cue: 'Espalda baja apoyada · Lleva hombro hacia rodilla contraria',
  },
  o6_heel_touches: {
    src: absMatImg,
    alt: 'Toques laterales de talón para oblicuos y cintura',
    cue: 'Rodillas dobladas · Inclina torso suave tocando un talón por lado',
  },
  o7_calf_squat_pulse: {
    src: squatLungeImg,
    alt: 'Sentadilla sostenida con elevación de talones',
    cue: 'Cadera fija abajo · Despega talones en puntas 1 seg',
  },
  o7_chair_tricep_hold: {
    src: chairTricepsImg,
    alt: 'Fondos en silla con pausa isométrica de 2 segundos para brazos',
    cue: 'Baja en 3 segundos, sostén abajo 2 seg y sube empujando firme',
  },

  // === FASE LÚTEA (14 ejercicios) ===
  l1_clamshell: {
    src: sidePilatesImg,
    alt: 'Pilates la almeja para glúteo medio',
    cue: 'De costado con talones juntos · Abre rodilla arriba con control',
  },
  l1_side_circles: {
    src: sidePilatesImg,
    alt: 'Círculos lentos estilo Pilates de pierna extendida de costado',
    cue: 'Pierna superior estirada · Dibuja círculos pequeños sin mover torso',
  },
  l2_wall_sit: {
    src: squatLungeImg,
    alt: 'Sentadilla isométrica apoyada en pared a 90 grados',
    cue: 'Espalda plana en pared · Muslos paralelos al suelo a 90°',
  },
  l2_wall_calf_lift: {
    src: legsWallImg,
    alt: 'Activación suave de pantorrillas apoyando espalda en pared',
    cue: 'Espalda en pared · Despega talones lento regulando glucosa',
  },
  l3_spinal_twist: {
    src: restorativeYogaImg,
    alt: 'Torsión suave de columna acostada en tapete',
    cue: 'Hombros apoyados en cruz · Rodillas caen juntas a un lado',
  },
  l3_legs_wall_luteal: {
    src: legsWallImg,
    alt: 'Descanso linfático con piernas arriba contra la pared',
    cue: 'Reduce retención premenstrual · Piernas en alto 8 minutos',
  },
  l4_single_leg_bridge: {
    src: gluteBridgeImg,
    alt: 'Puente de glúteos alternado a una pierna',
    cue: 'Una pierna a 90° arriba · Cadera nivelada empujando con talón',
  },
  l4_bridge_march: {
    src: gluteBridgeImg,
    alt: 'Marcha en puente de glúteos manteniendo cadera alta',
    cue: 'Pelvis elevada fija · Despega alternadamente un pie 5 cm del suelo',
  },
  l5_side_plank_knee: {
    src: sidePilatesImg,
    alt: 'Plancha lateral con rodilla apoyada para cintura',
    cue: 'Codo bajo el hombro · Despega la cintura en línea diagonal',
  },
  l5_side_plank_reach: {
    src: sidePilatesImg,
    alt: 'Plancha lateral con alcance de brazo y torsión suave de cintura',
    cue: 'Desde plancha lateral con rodilla · Pasa brazo libre por debajo suave',
  },
  l6_inner_thigh_lift: {
    src: sidePilatesImg,
    alt: 'Elevación interna de pierna estilo Pilates',
    cue: 'De costado · Sube controlada la pierna inferior extendida',
  },
  l6_inner_thigh_pulse: {
    src: sidePilatesImg,
    alt: 'Pulsos cortos en elevación interna de muslo',
    cue: 'Pierna inferior elevada arriba · 10 pulsos lentos activando aductor',
  },
  l7_superman_swim: {
    src: quadrupedCoreImg,
    alt: 'Nado suave boca abajo para espalda y glúteos',
    cue: 'Eleva brazo y pierna contrarios unos centímetros mirando al suelo',
  },
  l7_pilates_hundred_soft: {
    src: absMatImg,
    alt: 'Activación abdominal Pilates suave con piernas en mesa',
    cue: 'Rodillas a 90° en mesa · Bombea brazos largos al ritmo de tu respiración',
  },
};

export const ExercisePoseIllustration: React.FC<ExercisePoseIllustrationProps> = ({
  exerciseId,
  exerciseName,
  className = 'w-full',
}) => {
  const preset = EXERCISE_VISUAL_MAP[exerciseId] || EXERCISE_VISUAL_MAP.f1_chair_squats;

  return (
    <div className={`overflow-hidden rounded-xl bg-rose-50/40 dark:bg-slate-900 ${className}`}>
      <div className="aspect-[4/3] w-full overflow-hidden">
        <img
          src={preset.src}
          alt={exerciseName || preset.alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full h-full object-cover object-center"
        />
      </div>
      <div className="px-3 py-2 bg-white/95 dark:bg-slate-900/95 border-t border-purple-100/70 dark:border-slate-800">
        <p className="text-[11px] font-semibold text-purple-800 dark:text-purple-300 leading-snug text-center break-words">
          {preset.cue}
        </p>
      </div>
    </div>
  );
};
