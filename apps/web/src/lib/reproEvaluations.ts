/**
 * The reproduction forms (EQUORA's paper forms): semen evaluation and
 * embryo evaluation. Labels are in English for the app and in Spanish for
 * the PDF, like the paper forms.
 */

export interface Labeled {
  value: string
  en: string
  es: string
}

const l = (value: string, en: string, es: string): Labeled => ({ value, en, es })

export const labelOf = (options: readonly Labeled[], value: string, lang: 'en' | 'es') =>
  options.find((option) => option.value === value)?.[lang] ?? value

export interface PatientSnapshot {
  name: string
  owner: string
  farm: string
}

/** Another horse in the record (a mare inseminated, the recipient mare). */
export interface HorseRef {
  /** Set when it is a patient of the clinic. */
  patientId: string | null
  name: string
}

// ---------- Semen evaluation ----------

export const extenderOptions: Labeled[] = [
  l('BOTU_SEMEN', 'BotuSemen', 'BotuSemen'),
  l('INRA_96', 'INRA 96', 'INRA 96'),
  l('KENNEY', 'Kenney', 'Kenney'),
  l('EQUIPRO', 'EquiPro', 'EquiPro'),
  l('BOTU_CRIO', 'BotuCrio', 'BotuCrio'),
  l('OTHER', 'Other', 'Otro'),
]

export const semenTypeOptions: Labeled[] = [
  l('FRESH', 'Fresh', 'Fresco'),
  l('COOLED', 'Refrigerated', 'Refrigerado'),
  l('FROZEN', 'Frozen', 'Congelado'),
]

export interface InseminatedMare extends HorseRef {
  /** "YYYY-MM-DD" */
  date: string
  /** "HH:MM" */
  time: string
  note: string
}

export interface SemenData {
  patientSnapshot: PatientSnapshot | null
  /** Criadero: where the stallion stands. */
  farm: string
  /** Who collected (often a vet from outside the clinic). */
  collectedBy: string
  collectionTime: string
  doses: string
  volumePerDoseMl: string
  /** Millions of sperm per ml. */
  concentration: string
  concentrationUnknown: boolean
  totalMotility: string
  progressiveMotility: string
  extender: string
  extenderOther: string
  semenType: string
  hoursSinceCollection: string
  postShippingMotility: string
  mares: InseminatedMare[]
  notes: string
}

export function emptySemenData(): SemenData {
  return {
    patientSnapshot: null,
    farm: '',
    collectedBy: '',
    collectionTime: '',
    doses: '1',
    volumePerDoseMl: '',
    concentration: '',
    concentrationUnknown: false,
    totalMotility: '',
    progressiveMotility: '',
    extender: '',
    extenderOther: '',
    semenType: '',
    hoursSinceCollection: '',
    postShippingMotility: '',
    mares: [],
    notes: '',
  }
}

export function newInseminatedMare(date: string): InseminatedMare {
  return { patientId: null, name: '', date, time: '', note: '' }
}

// ---------- Embryo evaluation ----------

export const flushSolutionOptions: Labeled[] = [
  l('HARTMANN', 'Hartmann (lactated Ringer’s)', 'Hartmann (Ringer lactato)'),
  l('DPBS', 'DPBS', 'DPBS'),
  l('COMMERCIAL', 'Commercial flush medium', 'Medio comercial de lavado'),
  l('OTHER', 'Other', 'Otro'),
]

export const embryoStageOptions: Labeled[] = [
  l('MORULA', 'Morula', 'Mórula'),
  l('EARLY_BLASTOCYST', 'Early blastocyst', 'Blastocito temprano'),
  l('BLASTOCYST', 'Blastocyst', 'Blastocito'),
  l('EXPANDED_BLASTOCYST', 'Expanded blastocyst', 'Blastocito expandido'),
  l('OTHER', 'Other', 'Otro'),
]

export const embryoGradeOptions: Labeled[] = [
  l('1', 'Grade 1: Excellent', 'Grado 1: Excelente'),
  l('2', 'Grade 2: Good', 'Grado 2: Bueno'),
  l('3', 'Grade 3: Fair – poor', 'Grado 3: Aceptable – Pobre'),
  l('4', 'Grade 4: Degenerated', 'Grado 4: Degenerado'),
]

export interface Embryo {
  stage: string
  stageOther: string
  /** Diameter in µm. */
  sizeUm: string
  grade: string
}

export interface EmbryoData {
  patientSnapshot: PatientSnapshot | null
  recipient: HorseRef
  /** Hora: "HH:MM" */
  time: string
  flushDate: string
  /** e.g. "8–9" */
  daysPostOvulation: string
  solution: string
  solutionOther: string
  /** "Tipo de Sulft." on the paper form. */
  sulftType: string
  /** Liters. */
  volumeInfused: string
  volumeRecovered: string
  flushCount: string
  /** YES / NO / '' */
  embryoFound: string
  embryos: Embryo[]
  notes: string
}

export function newEmbryo(): Embryo {
  return { stage: '', stageOther: '', sizeUm: '', grade: '' }
}

export function emptyEmbryoData(today: string): EmbryoData {
  return {
    patientSnapshot: null,
    recipient: { patientId: null, name: '' },
    time: '',
    flushDate: today,
    daysPostOvulation: '',
    solution: '',
    solutionOther: '',
    sulftType: '',
    volumeInfused: '',
    volumeRecovered: '',
    flushCount: '1',
    embryoFound: '',
    embryos: [newEmbryo()],
    notes: '',
  }
}

export function embryoStageText(embryo: Embryo, lang: 'en' | 'es') {
  if (!embryo.stage) return ''
  if (embryo.stage === 'OTHER') return embryo.stageOther.trim() || labelOf(embryoStageOptions, 'OTHER', lang)
  return labelOf(embryoStageOptions, embryo.stage, lang)
}

// ---------- Both ----------

export const evaluationKindLabels = {
  REHAB_BASELINE: { en: 'Rehab baseline', title: 'Rehabilitation baseline examination' },
  SEMEN: { en: 'Semen evaluation', title: 'Semen evaluation' },
  EMBRYO: { en: 'Embryo evaluation', title: 'Embryo evaluation' },
} as const

/** Fills anything missing (older saves) with the empty form's values. */
export function withEmpty<T extends object>(empty: T, data: Partial<T> | undefined): T {
  return { ...empty, ...(data ?? {}) }
}
