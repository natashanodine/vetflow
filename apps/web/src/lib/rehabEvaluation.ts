/**
 * The rehabilitation baseline examination (Dra. Carmen Cox's form): its
 * fields, the options of each dropdown, and the rules that turn the plan
 * (section 12) into sessions in the agenda.
 */

// ---------- Option lists ----------

export interface Option {
  value: string
  label: string
}

const opts = (...labels: string[]): Option[] => labels.map((label) => ({ value: label, label }))

export const disciplineOptions = opts(
  'Dressage',
  'Show jumping',
  'Eventing',
  'Endurance',
  'Racing',
  'Polo',
  'Western / reining',
  'Pleasure / trail',
  'Breeding',
  'Retired',
  'Other',
)

export const bcsOptions = opts('1', '2', '3', '4', '5', '6', '7', '8', '9')

export const competitionOptions = opts(
  'Not competing',
  'Leisure',
  'In training',
  'Local / regional',
  'National',
  'International',
)

export const durationUnits: Option[] = [
  { value: 'DAYS', label: 'days' },
  { value: 'WEEKS', label: 'weeks' },
  { value: 'MONTHS', label: 'months' },
  { value: 'YEARS', label: 'years' },
]

export const imagingOptions = opts('X-ray', 'Ultrasound', 'MRI', 'CT', 'Scintigraphy', 'Other')

export const normalAbnormal = opts('Normal', 'Abnormal')
export const yesNo = opts('No', 'Yes')

export const muscleGradeOptions = opts(
  'Normal',
  'Mild atrophy',
  'Moderate atrophy',
  'Severe atrophy',
  'Hypertrophy',
)

export const painScaleOptions: Option[] = [
  { value: '0', label: '0 – No response' },
  { value: '1', label: '1 – Mild sensitivity' },
  { value: '2', label: '2 – Moderate sensitivity' },
  { value: '3', label: '3 – Marked sensitivity / avoidance' },
]

export const romOptions = opts(
  'Normal ROM',
  'Reduced ROM',
  'Pain during movement',
  'Resistance or stiffness',
  'Asymmetry',
)

export const aaepOptions: Option[] = [
  { value: '0', label: '0 – Sound' },
  { value: '1', label: '1 – Inconsistent' },
  { value: '2', label: '2 – Consistent under certain circumstances' },
  { value: '3', label: '3 – Consistent at trot' },
  { value: '4', label: '4 – Obvious, marked head nod' },
  { value: '5', label: '5 – Minimal weight bearing' },
]

export const flexibilityOptions = opts('Full', 'Reduced', 'Painful', 'Resists', 'Unable')

export const neuroOptions = opts('Normal', 'Abnormal', 'Not assessed')

export const rehabScoreOptions: Option[] = [
  { value: '0', label: '0 – Severely compromised' },
  { value: '1', label: '1 – Markedly compromised' },
  { value: '2', label: '2 – Moderately compromised' },
  { value: '3', label: '3 – Mildly compromised' },
  { value: '4', label: '4 – Near normal' },
  { value: '5', label: '5 – Normal' },
]

export const interventionOptions = opts(
  'Therapeutic massage',
  'Stretching exercises',
  'Joint mobilization',
  'Therapeutic exercises',
  'Core strengthening',
  'Proprioceptive training',
  'Balance exercises',
  'Controlled walking / exercise',
  'Therapeutic modalities',
  'Other',
)

/** How often an intervention is done. Weekly ones spread over the open weekdays. */
export const frequencyOptions: Option[] = [
  { value: '7', label: 'Every day' },
  { value: '6', label: '6 times a week' },
  { value: '5', label: '5 times a week' },
  { value: '4', label: '4 times a week' },
  { value: '3', label: '3 times a week' },
  { value: '2', label: '2 times a week' },
  { value: '1', label: 'Once a week' },
  { value: 'BIWEEKLY', label: 'Every 2 weeks' },
]

export const conclusionOptions: Option[] = [
  { value: 'SUITABLE', label: 'Suitable for rehabilitation' },
  { value: 'MODIFICATIONS', label: 'Suitable with exercise modifications' },
  { value: 'FURTHER_DIAGNOSTICS', label: 'Requires further diagnostic investigation' },
  { value: 'NOT_SUITABLE', label: 'Not suitable for rehabilitation at this time' },
]

// ---------- Rows of the tables and lists ----------

export const generalPostureItems = [
  ['headNeck', 'Head and neck position'],
  ['back', 'Back posture'],
  ['pelvis', 'Pelvic alignment'],
  ['weight', 'Weight distribution'],
  ['muscleSymmetry', 'Muscle symmetry'],
  ['limbAlignment', 'Limb alignment'],
] as const

export const muscleRegions = [
  ['neck', 'Neck'],
  ['shoulder', 'Shoulder'],
  ['thoracic', 'Thoracic muscles'],
  ['lumbar', 'Lumbar muscles'],
  ['gluteal', 'Gluteal muscles'],
  ['quadriceps', 'Quadriceps'],
  ['hamstrings', 'Hamstrings'],
] as const

export const posturalAbnormalityItems = [
  ['swayRoach', 'Swayback / Roach back'],
  ['pelvicAsymmetry', 'Pelvic asymmetry'],
  ['unevenWeight', 'Uneven weight bearing'],
  ['abnormalLimb', 'Abnormal limb positioning'],
] as const

export const palpationRegions = [
  ['cervicalMuscles', 'Cervical muscles'],
  ['cervicalVertebrae', 'Cervical vertebrae'],
  ['withers', 'Withers'],
  ['thoracicSpine', 'Thoracic spine'],
  ['longissimus', 'Longissimus dorsi'],
  ['lumbar', 'Lumbar region'],
  ['sacroiliac', 'Sacroiliac region'],
  ['gluteal', 'Gluteal muscles'],
  ['hamstrings', 'Hamstrings'],
  ['quadriceps', 'Quadriceps'],
  ['pectoral', 'Pectoral muscles'],
  ['shoulder', 'Shoulder muscles'],
  ['triceps', 'Triceps'],
  ['hip', 'Hip region'],
] as const

export const romJoints = [
  ['cervicalFlexion', 'Cervical flexion'],
  ['cervicalExtension', 'Cervical extension'],
  ['cervicalLateral', 'Cervical lateral flexion'],
  ['shoulder', 'Shoulder'],
  ['elbow', 'Elbow'],
  ['carpus', 'Carpus'],
  ['fetlock', 'Fetlock'],
  ['hip', 'Hip'],
  ['stifle', 'Stifle'],
  ['hock', 'Hock'],
  ['lumbar', 'Lumbar mobility'],
] as const

/** Gait items, each with options that fit it. */
export const gaitGroups = [
  {
    key: 'walk',
    title: 'Walk',
    items: [
      ['rhythm', 'Rhythm', opts('Regular', 'Irregular')],
      ['strideLength', 'Stride length', opts('Normal', 'Shortened', 'Lengthened', 'Uneven')],
      ['symmetry', 'Symmetry', opts('Symmetric', 'Asymmetric')],
      ['headCarriage', 'Head carriage', opts('Normal', 'High', 'Low', 'Tilted', 'Head nod')],
      ['pelvicMovement', 'Pelvic movement', opts('Symmetric', 'Asymmetric', 'Restricted', 'Hip hike')],
      ['tracking', 'Tracking', opts('Tracking up', 'Short of tracking', 'Overtracking', 'Plaiting', 'Wide')],
    ],
  },
  {
    key: 'trot',
    title: 'Trot',
    items: [
      ['rhythm', 'Rhythm', opts('Regular', 'Irregular')],
      ['strideLength', 'Stride length', opts('Normal', 'Shortened', 'Lengthened', 'Uneven')],
      ['symmetry', 'Symmetry', opts('Symmetric', 'Asymmetric')],
      ['headMovement', 'Head movement', opts('Normal', 'Head nod', 'Stiff', 'Excessive')],
      ['pelvicMovement', 'Pelvic movement', opts('Symmetric', 'Asymmetric', 'Restricted', 'Hip hike')],
      ['limbFlight', 'Limb flight', opts('Normal', 'Paddling', 'Winging', 'Low arc', 'High arc')],
    ],
  },
  {
    key: 'additional',
    title: 'Additional assessment',
    items: [
      ['backingUp', 'Backing up', opts('Normal', 'Reluctant', 'Difficult', 'Painful', 'Unable')],
      ['turning', 'Turning', opts('Normal', 'Reluctant', 'Difficult', 'Painful', 'Unable')],
      ['circling', 'Circling', opts('Normal', 'Reluctant', 'Difficult', 'Painful', 'Unable')],
      ['transitions', 'Transitions', opts('Smooth', 'Abrupt', 'Resistant', 'Unbalanced')],
      ['backMobility', 'Back mobility', opts('Normal', 'Reduced', 'Stiff', 'Painful')],
      ['willingness', 'Willingness to move', opts('Willing', 'Hesitant', 'Reluctant', 'Refuses')],
    ],
  },
] as const

export const lamenessItems = [
  ['straight', 'Straight line'],
  ['leftCircle', 'Left circle'],
  ['rightCircle', 'Right circle'],
] as const

/** Flexibility tests; `sides` ones are scored left and right. */
export const flexibilityTests = [
  ['lateralCervical', 'Lateral cervical flexion', true],
  ['cervicalFlexExt', 'Cervical extension and flexion', false],
  ['carrot', 'Carrot stretches', true],
  ['tlFlexion', 'Thoracolumbar flexion', false],
  ['tlExtension', 'Thoracolumbar extension', false],
  ['pelvicTilt', 'Pelvic tilt', false],
  ['backingUp', 'Backing up', false],
  ['controlledTurns', 'Controlled turns', false],
  ['protraction', 'Limb protraction and retraction', false],
] as const

export const neuroItems = [
  ['proprioception', 'Proprioception'],
  ['limbPlacement', 'Limb placement'],
  ['coordination', 'Coordination'],
  ['balance', 'Balance'],
  ['ataxia', 'Ataxia'],
  ['weakness', 'Weakness'],
  ['reflexes', 'Abnormal reflexes'],
] as const

export const rehabParameters = [
  ['muscleSymmetry', 'Muscle symmetry'],
  ['muscleDevelopment', 'Muscle development'],
  ['flexibility', 'Flexibility'],
  ['jointMobility', 'Joint mobility'],
  ['posturalControl', 'Postural control'],
  ['coreStability', 'Core stability'],
  ['balance', 'Balance'],
  ['coordination', 'Coordination'],
  ['proprioception', 'Proprioception'],
  ['movementQuality', 'Overall movement quality'],
] as const

/** Section 10: photos can be uploaded; videos are links (e.g. Google Drive). */
export const mediaViews = [
  ['front', 'Front view', 'photo'],
  ['rear', 'Rear view', 'photo'],
  ['leftLateral', 'Left lateral view', 'photo'],
  ['rightLateral', 'Right lateral view', 'photo'],
  ['walkStraight', 'Walk – straight line', 'video'],
  ['trotStraight', 'Trot – straight line', 'video'],
  ['walkCircles', 'Walk – circles (both directions)', 'video'],
  ['functional', 'Functional movement videos', 'video'],
] as const

// ---------- The answers ----------

export interface Choice {
  value: string
  note: string
}
export interface Sides {
  left: string
  right: string
  note: string
}
export interface MedicationEntry {
  name: string
  dose: string
  frequency: string
  /** Already in (or now saved to) the patient's medications. */
  medicationId: string | null
}
export interface ImagingEntry {
  type: string
  date: string
  findings: string
}
export interface Intervention {
  type: string
  other: string
  durationMinutes: number
  /** A frequencyOptions value. */
  frequency: string
  /** Weekdays (0 = Sunday … 6 = Saturday) it is done on. */
  days: number[]
}
export interface MediaEntry {
  done: boolean
  attachmentId: string | null
  attachmentUrl: string | null
  link: string
}

export interface RehabData {
  /** The patient as they were when examined (for the report). */
  patientSnapshot: {
    name: string
    owner: string
    farm: string
    breed: string
    age: string
    sex: string
    color: string
  } | null
  info: { discipline: string; disciplineOther: string; bcs: string }
  history: {
    primaryReason: string
    previousInjuries: string[]
    previousSurgeries: string[]
    previousLameness: string[]
    medications: MedicationEntry[]
    previousRehab: string[]
    exerciseRoutine: string
    competitionLevel: string
    problemDurationValue: string
    problemDurationUnit: string
    imaging: ImagingEntry[]
    ownerPerformance: string
    ownerBehavior: string
    ownerStiffness: string
    ownerMovements: string
    ownerExerciseIntolerance: string
  }
  posture: {
    general: Record<string, Choice>
    muscles: Record<string, Sides>
    abnormalities: Record<string, Choice>
  }
  palpation: Record<string, { score: string; findings: string }>
  rom: Record<string, Sides>
  gait: Record<string, Record<string, Choice>>
  lameness: Record<string, Choice>
  flexibility: Record<string, Sides & { value: string }>
  neuro: Record<string, Choice>
  scores: Record<string, string>
  media: Record<string, MediaEntry>
  findings: { primary: string[]; secondary: string[]; diagnosticRecommendations: string }
  plan: {
    goals: string[]
    interventions: Intervention[]
    restrictions: string
    startDate: string
    startTime: string
    periodValue: number
    periodUnit: 'WEEKS' | 'MONTHS'
    /** NONE, ONCE (after N weeks) or REPEAT (every N weeks). */
    reEvaluation: 'NONE' | 'ONCE' | 'REPEAT'
    reEvaluationWeeks: number
    reEvaluationMinutes: number
  }
  conclusion: { status: string; comments: string }
}

const choice = (): Choice => ({ value: '', note: '' })
const sides = (): Sides => ({ left: '', right: '', note: '' })
const table = <T>(rows: readonly (readonly [string, ...unknown[]])[], make: () => T) =>
  Object.fromEntries(rows.map(([key]) => [key, make()])) as Record<string, T>

export function newIntervention(type = ''): Intervention {
  return { type, other: '', durationMinutes: 30, frequency: '3', days: spreadDays(3) }
}

export function emptyRehabData(today: string): RehabData {
  return {
    patientSnapshot: null,
    info: { discipline: '', disciplineOther: '', bcs: '' },
    history: {
      primaryReason: '',
      previousInjuries: [''],
      previousSurgeries: [''],
      previousLameness: [''],
      medications: [],
      previousRehab: [''],
      exerciseRoutine: '',
      competitionLevel: '',
      problemDurationValue: '',
      problemDurationUnit: 'WEEKS',
      imaging: [],
      ownerPerformance: '',
      ownerBehavior: '',
      ownerStiffness: '',
      ownerMovements: '',
      ownerExerciseIntolerance: '',
    },
    posture: {
      general: table(generalPostureItems, choice),
      muscles: table(muscleRegions, sides),
      abnormalities: table(posturalAbnormalityItems, choice),
    },
    palpation: table(palpationRegions, () => ({ score: '', findings: '' })),
    rom: table(romJoints, sides),
    gait: Object.fromEntries(gaitGroups.map((group) => [group.key, table(group.items, choice)])),
    lameness: table(lamenessItems, choice),
    flexibility: table(flexibilityTests, () => ({ ...sides(), value: '' })),
    neuro: table(neuroItems, choice),
    scores: table(rehabParameters, () => ''),
    media: table(mediaViews, () => ({ done: false, attachmentId: null, attachmentUrl: null, link: '' })),
    findings: { primary: ['', '', ''], secondary: ['', '', ''], diagnosticRecommendations: '' },
    plan: {
      goals: ['', '', ''],
      interventions: [newIntervention(), newIntervention(), newIntervention()],
      restrictions: '',
      startDate: today,
      startTime: '09:00',
      periodValue: 6,
      periodUnit: 'WEEKS',
      reEvaluation: 'ONCE',
      reEvaluationWeeks: 6,
      reEvaluationMinutes: 60,
    },
    conclusion: { status: '', comments: '' },
  }
}

/** Fills anything missing (older saves) with the empty form's values. */
export function withDefaults(data: Partial<RehabData> | undefined, today: string): RehabData {
  const empty = emptyRehabData(today)
  const merge = (base: unknown, value: unknown): unknown => {
    if (value === undefined || value === null) return base
    if (Array.isArray(base) || Array.isArray(value)) return value
    if (typeof base === 'object' && base !== null && typeof value === 'object') {
      const result: Record<string, unknown> = { ...(base as Record<string, unknown>) }
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        result[key] = merge((base as Record<string, unknown>)[key], item)
      }
      return result
    }
    return value
  }
  return merge(empty, data) as RehabData
}

// ---------- Section 11: summary of sections 4, 5 and 7 ----------

const labelOf = (rows: readonly (readonly [string, string, ...unknown[]])[], key: string) =>
  rows.find(([rowKey]) => rowKey === key)?.[1] ?? key

/** Section 4: regions with pain (score 1–3) or findings written down. */
export function musclesNeedingAttention(data: RehabData) {
  return Object.entries(data.palpation)
    .filter(([, row]) => (row.score && row.score !== '0') || row.findings.trim())
    .map(([key, row]) => {
      const parts = [row.score ? `pain ${row.score}/3` : '', row.findings.trim()].filter(Boolean)
      return `${labelOf(palpationRegions, key)}${parts.length ? ` (${parts.join(' – ')})` : ''}`
    })
}

/** Section 5: joints that aren't Normal ROM, per side. */
export function painOrRestrictedAreas(data: RehabData) {
  return Object.entries(data.rom)
    .map(([key, row]) => {
      const sideText = (['left', 'right'] as const)
        .filter((side) => row[side] && row[side] !== 'Normal ROM')
        .map((side) => `${side === 'left' ? 'L' : 'R'}: ${row[side]}`)
      if (sideText.length === 0 && !row.note.trim()) return null
      return `${labelOf(romJoints, key)}${sideText.length ? ` (${sideText.join(', ')})` : ''}${row.note.trim() ? ` – ${row.note.trim()}` : ''}`
    })
    .filter((item): item is string => item !== null)
}

/** Section 7: tests that weren't Full. */
export function functionalLimitations(data: RehabData) {
  return flexibilityTests
    .map(([key, label, hasSides]) => {
      const row = data.flexibility[key]
      if (!row) return null
      const values = hasSides
        ? (['left', 'right'] as const)
            .filter((side) => row[side] && row[side] !== 'Full')
            .map((side) => `${side === 'left' ? 'L' : 'R'}: ${row[side]}`)
        : row.value && row.value !== 'Full'
          ? [row.value]
          : []
      if (values.length === 0 && !row.note.trim()) return null
      return `${label}${values.length ? ` (${values.join(', ')})` : ''}${row.note.trim() ? ` – ${row.note.trim()}` : ''}`
    })
    .filter((item): item is string => item !== null)
}

export function hasNeuroAbnormality(data: RehabData) {
  return Object.values(data.neuro).some((row) => row.value === 'Abnormal')
}

export function rehabScoreSummary(data: RehabData) {
  const values = Object.values(data.scores).filter((value) => value !== '').map(Number)
  if (values.length === 0) return null
  const total = values.reduce((sum, value) => sum + value, 0)
  return { total, max: values.length * 5, average: total / values.length, count: values.length }
}

// ---------- Section 12: the sessions ----------

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0]

/** n days a week spread over the week (3 → Mon, Wed, Fri). */
export function spreadDays(timesPerWeek: number, openDays: number[] = [1, 2, 3, 4, 5]) {
  const days = MONDAY_FIRST.filter((day) => openDays.includes(day))
  if (timesPerWeek >= 7) return [...MONDAY_FIRST]
  if (timesPerWeek >= days.length) {
    // More than the clinic's open days: use weekend days too.
    const extra = MONDAY_FIRST.filter((day) => !days.includes(day)).slice(0, timesPerWeek - days.length)
    return [...days, ...extra]
  }
  if (timesPerWeek <= 0) return []
  if (timesPerWeek === 1) return [days[0]!]
  // Spread evenly from the first to the last open day (3 → Mon, Wed, Fri);
  // twice a week leaves a gap of three days (Mon, Thu).
  if (timesPerWeek === 2) return [days[0]!, days[Math.ceil(days.length / 2)]!]
  return Array.from({ length: timesPerWeek }, (_, index) =>
    days[Math.round((index * (days.length - 1)) / (timesPerWeek - 1))]!,
  )
}

export const weekdayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function interventionName(intervention: Intervention) {
  return intervention.type === 'Other' ? intervention.other.trim() || 'Other' : intervention.type
}

/** e.g. "30 min · 3 times a week (Mon, Wed, Fri)" */
export function describeIntervention(intervention: Intervention) {
  const frequency = frequencyOptions.find((option) => option.value === intervention.frequency)
  const days = MONDAY_FIRST.filter((day) => intervention.days.includes(day)).map((day) => weekdayShort[day])
  return `${intervention.durationMinutes} min · ${frequency?.label ?? ''}${days.length ? ` (${days.join(', ')})` : ''}`
}

function parseDay(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year!, month! - 1, day))
}

function keyOf(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function periodEnd(plan: RehabData['plan']) {
  const start = parseDay(plan.startDate)
  const end = new Date(start)
  if (plan.periodUnit === 'MONTHS') end.setUTCMonth(end.getUTCMonth() + plan.periodValue)
  else end.setUTCDate(end.getUTCDate() + plan.periodValue * 7)
  return end
}

export interface PlannedSession {
  /** "YYYY-MM-DD" before the clinic's closed days are taken into account. */
  date: string
  dayOffset: number
  name: string
  description: string
  durationMinutes: number
}

/**
 * The rehab programme as sessions: on each day, the interventions due that
 * day make one session (their times added up), and re-evaluations join the
 * session of their day or get their own.
 */
export function planRehabSessions(plan: RehabData['plan']): PlannedSession[] {
  const interventions = plan.interventions.filter(
    (item) => item.type && item.days.length > 0 && item.durationMinutes > 0,
  )
  if (!plan.startDate || !(plan.periodValue > 0)) return []
  const start = parseDay(plan.startDate)
  const end = periodEnd(plan)
  const days = new Map<string, { items: string[]; minutes: number; reEvaluation: boolean }>()

  for (let day = new Date(start); day < end; day.setUTCDate(day.getUTCDate() + 1)) {
    const week = Math.floor((day.getTime() - start.getTime()) / (7 * 86_400_000))
    const due = interventions.filter(
      (item) =>
        item.days.includes(day.getUTCDay()) && (item.frequency !== 'BIWEEKLY' || week % 2 === 0),
    )
    if (due.length === 0) continue
    days.set(keyOf(day), {
      items: due.map(interventionName),
      minutes: due.reduce((sum, item) => sum + item.durationMinutes, 0),
      reEvaluation: false,
    })
  }

  if (plan.reEvaluation !== 'NONE' && plan.reEvaluationWeeks > 0) {
    const every = plan.reEvaluationWeeks * 7
    for (let offset = every; ; offset += every) {
      const day = new Date(start)
      day.setUTCDate(day.getUTCDate() + offset)
      // A repeating re-evaluation stays within the programme (its last day included).
      if (plan.reEvaluation === 'REPEAT' && day > end) break
      const key = keyOf(day)
      const session = days.get(key) ?? { items: [], minutes: 0, reEvaluation: false }
      session.reEvaluation = true
      session.minutes += plan.reEvaluationMinutes
      days.set(key, session)
      if (plan.reEvaluation === 'ONCE') break
    }
  }

  const sorted = [...days.entries()].sort(([a], [b]) => a.localeCompare(b))
  const first = sorted[0] ? parseDay(sorted[0][0]) : start
  let sessionNumber = 0
  return sorted.map(([date, session]) => {
    const parts: string[] = []
    if (session.items.length > 0) {
      sessionNumber += 1
      parts.push(`Session ${sessionNumber}`)
    }
    if (session.reEvaluation) parts.push('Re-evaluation')
    return {
      date,
      dayOffset: Math.round((parseDay(date).getTime() - first.getTime()) / 86_400_000),
      name: parts.join(' + '),
      description: [...session.items, ...(session.reEvaluation ? ['Rehabilitation re-evaluation'] : [])].join(', '),
      durationMinutes: Math.min(480, Math.max(15, session.minutes)),
    }
  })
}

export const conclusionLabel = (value: string) =>
  conclusionOptions.find((option) => option.value === value)?.label ?? ''
