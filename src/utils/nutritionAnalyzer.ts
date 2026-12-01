import { MealRecord } from '../types';

export interface NutritionAnalysisResult {
  tags: MealRecord['tags'];
  explanation: string;
  detectedItems: string[];
}

interface FoodPattern {
  keywords: string[];
  tag: MealRecord['tags'][number];
  label: string;
}

const FOOD_PATTERNS: FoodPattern[] = [
  // 1. Proteínas
  {
    keywords: [
      'pollo', 'pechuga', 'huevo', 'huevos', 'clara', 'claras', 'carne', 'bistec', 'res', 
      'pavo', 'jamon', 'atun', 'salmon', 'pescado', 'mariscos', 'camaron', 'tofu', 'tempeh', 
      'panela', 'queso cottage', 'proteina', 'whey', 'lentejas', 'frijoles', 'garbanzos', 
      'arrachera', 'cerdo', 'edamame', 'carne molida', 'milanesa'
    ],
    tag: 'protein',
    label: 'Proteína',
  },
  // 2. Fibra vegetal
  {
    keywords: [
      'espinaca', 'espinacas', 'lechuga', 'ensalada', 'brocoli', 'verduras', 'vegetales', 
      'champiñones', 'hongos', 'nopales', 'nopal', 'calabaza', 'calabacita', 'zanahoria', 
      'jitomate', 'tomate', 'pepino', 'apio', 'chia', 'linaza', 'manzana', 'fresas', 
      'frutos rojos', 'moras', 'arandanos', 'fruta', 'frutas', 'hojas verdes', 'col', 
      'esparragos', 'durazno', 'duraznos', 'platano', 'papaya', 'pico de gallo'
    ],
    tag: 'fiber',
    label: 'Fibra vegetal',
  },
  // 3. Grasas saludables
  {
    keywords: [
      'aguacate', 'guacamole', 'nuez', 'nueces', 'almendras', 'almendra', 'aceite de oliva', 
      'salmon', 'semillas', 'cacahuate', 'cacahuates', 'crema de cacahuate', 'mantequilla de mani', 
      'aceitunas', 'crema', 'queso'
    ],
    tag: 'healthy_fats',
    label: 'Grasas saludables',
  },
  // 4. Carbohidratos complejos
  {
    keywords: [
      'avena', 'quinoa', 'arroz integral', 'tortilla', 'tortillas', 'maiz', 'chilaquiles', 
      'camote', 'batata', 'frijol', 'frijoles', 'lentejas', 'garbanzo', 'papa cocida', 
      'papas hervidas', 'masa madre', 'pan integral'
    ],
    tag: 'complex_carbs',
    label: 'Carbohidratos complejos',
  },
  // 5. Harinas refinadas
  {
    keywords: [
      'pan blanco', 'bolillo', 'telera', 'harina', 'pasta', 'espagueti', 'fideos', 
      'pizza', 'hot cakes', 'pancakes', 'waffles', 'crepas', 'galletas', 'dona', 
      'donas', 'pan dulce', 'baguette', 'croissant', 'maruchan'
    ],
    tag: 'refined_carbs',
    label: 'Harinas refinadas',
  },
  // 6. Azúcar añadido
  {
    keywords: [
      'azucar', 'miel', 'jarabe', 'chocolate', 'mermelada', 'helado', 'refresco', 
      'frappe', 'gomitas', 'caramelo', 'dulce', 'dulces', 'cajeta', 'lechera', 
      'duraznos con crema', 'pastel', 'postre', 'nutella'
    ],
    tag: 'added_sugar',
    label: 'Azúcar añadido',
  },
  // 7. Ultraprocesados
  {
    keywords: [
      'cheetos', 'chettos', 'papas fritas', 'sabritas', 'doritos', 'ruffles', 'papitas', 
      'salchicha', 'nuggets', 'embutidos', 'maruchan', 'fritura', 'frituras', 'barrita procesada', 
      'comida rapida', 'chucherias'
    ],
    tag: 'ultraprocessed',
    label: 'Ultraprocesado',
  },
];

/**
 * Analiza el texto ingresado por la usuaria y deduce de forma automática qué nutrientes aporta el plato.
 */
export function analyzeMealNutrition(text: string): NutritionAnalysisResult {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  
  if (!normalized.trim()) {
    return {
      tags: [],
      explanation: 'Escribe tu comida (ej. "Huevos con aguacate" o "Duraznos con crema") para autodetectar qué aporta.',
      detectedItems: [],
    };
  }

  const detectedTags = new Set<MealRecord['tags'][number]>();
  const detectedLabels: string[] = [];

  for (const pattern of FOOD_PATTERNS) {
    for (const kw of pattern.keywords) {
      const normalizedKw = kw.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      // Buscamos palabra completa o fragmento claro
      if (normalized.includes(normalizedKw)) {
        detectedTags.add(pattern.tag);
        if (!detectedLabels.includes(pattern.label)) {
          detectedLabels.push(pattern.label);
        }
        break;
      }
    }
  }

  const finalTags = Array.from(detectedTags);

  // Explicación amigable y personalizada para Jaqui
  let explanation = '';
  if (finalTags.length === 0) {
    // Si no reconoció palabras clave específicas, por defecto sugiere carbohidratos/energía general
    finalTags.push('complex_carbs');
    explanation = 'Plato registrado. Puedes pulsar las etiquetas abajo para ajustar si aporta proteína, fibra o grasas.';
  } else {
    const listLabels = detectedLabels.join(', ');
    if (finalTags.includes('protein') && (finalTags.includes('fiber') || finalTags.includes('healthy_fats'))) {
      explanation = `¡Gran balance detectado! Aporta ${listLabels}. Esta combinación ayuda a mantener glucosa estable y energía sostenida.`;
    } else if (finalTags.includes('added_sugar') || finalTags.includes('ultraprocessed')) {
      explanation = `Identificado: ${listLabels}. Perfecto para disfrutar como postre o gusto sin culpa tras una comida con fibra o proteína.`;
    } else {
      explanation = `Aportes nutricionales identificados: ${listLabels}. Detectado automáticamente para que no tengas que calcularlo.`;
    }
  }

  return {
    tags: finalTags,
    explanation,
    detectedItems: detectedLabels,
  };
}

/**
 * Lista de sugerencias populares y cotidianas para facilitar el registro rápido a Jaqui
 */
export const POPULAR_MEALS_JAQUI = [
  {
    type: 'breakfast' as const,
    name: 'Huevos con frijoles y aguacate',
    desc: 'Huevos revueltos con frijoles y aguacate fresco',
    tags: ['protein', 'fiber', 'healthy_fats', 'complex_carbs'] as MealRecord['tags'],
    postMealEnergy: 'high' as const,
    hint: 'Proteína completa + Grasas buenas',
  },
  {
    type: 'breakfast' as const,
    name: 'Chilaquiles con pollo y crema',
    desc: 'Chilaquiles verdes o rojos con pollo deshebrado, queso y crema',
    tags: ['protein', 'complex_carbs', 'healthy_fats'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Sabor mexicano con proteína magra',
  },
  {
    type: 'breakfast' as const,
    name: 'Quesadillas de maíz con pico de gallo',
    desc: '2 quesadillas de maíz con queso oaxaca y pico de gallo',
    tags: ['protein', 'complex_carbs', 'fiber'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Rápido y saciante',
  },
  {
    type: 'lunch' as const,
    name: 'Pechuga asada con arroz y ensalada',
    desc: 'Pechuga de pollo a la plancha con arroz blanco y ensalada verde con limón',
    tags: ['protein', 'complex_carbs', 'fiber'] as MealRecord['tags'],
    postMealEnergy: 'high' as const,
    hint: 'Clásico nutritivo y digestión ligera',
  },
  {
    type: 'lunch' as const,
    name: 'Tacos de bistec o pollo con verdura',
    desc: 'Tacos con tortilla de maíz, cebolla, cilantro y salsa',
    tags: ['protein', 'complex_carbs'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Rico en hierro y proteína',
  },
  {
    type: 'dinner' as const,
    name: 'Sándwich de pavo con aguacate y panela',
    desc: 'Sándwich con jamón de pavo, queso panela, lechuga y aguacate',
    tags: ['protein', 'fiber', 'healthy_fats'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Cena ligera que no altera el sueño',
  },
  {
    type: 'dinner' as const,
    name: 'Tostadas de atún o tinga con lechuga',
    desc: 'Tostadas horneadas con atún o pollo en tinga y lechuga picada',
    tags: ['protein', 'fiber', 'complex_carbs'] as MealRecord['tags'],
    postMealEnergy: 'high' as const,
    hint: 'Ligero y digestivo antes de dormir',
  },
  {
    type: 'snack' as const,
    name: 'Duraznos con crema',
    desc: 'Duraznos en almíbar o naturales con crema y un toque de canela',
    tags: ['added_sugar', 'healthy_fats', 'fiber'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Postre dulce delicioso',
  },
  {
    type: 'snack' as const,
    name: 'Papas con limón y salsa',
    desc: 'Papas fritas crujientes con limón y salsa picante',
    tags: ['refined_carbs', 'ultraprocessed'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Antojo salado crujiente',
  },
  {
    type: 'snack' as const,
    name: 'Cheetos o botana',
    desc: 'Cheetos con limón',
    tags: ['refined_carbs', 'ultraprocessed'] as MealRecord['tags'],
    postMealEnergy: 'normal' as const,
    hint: 'Antojo de botana',
  },
  {
    type: 'snack' as const,
    name: 'Fruta picada con chilito',
    desc: 'Pepino, jícama o sandía con limón y chilito piquín',
    tags: ['fiber'] as MealRecord['tags'],
    postMealEnergy: 'high' as const,
    hint: 'Hidratante y refrescante',
  },
];
