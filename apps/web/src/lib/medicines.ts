/** The clinic's medicines catalog: types, labels and dose calculations. */

export const medicineSpecies = ['HORSE', 'DOG', 'CAT', 'BIRD', 'RABBIT', 'REPTILE', 'OTHER'] as const
export type MedicineSpecies = (typeof medicineSpecies)[number]

export const speciesLabels: Record<MedicineSpecies, string> = {
  HORSE: 'Horse',
  DOG: 'Dog',
  CAT: 'Cat',
  BIRD: 'Bird',
  RABBIT: 'Rabbit',
  REPTILE: 'Reptile',
  OTHER: 'Other',
}

export const doseUnits = ['mg/kg', 'mcg/kg', 'ml/kg', 'IU/kg', 'g/kg', 'ml/100kg'] as const
export type DoseUnit = (typeof doseUnits)[number]

export const concentrationUnits = ['mg/ml', 'mcg/ml', 'IU/ml', 'g/ml', 'mg/tablet', 'mg/g', '%'] as const
export type ConcentrationUnit = (typeof concentrationUnits)[number]

export const routeLabels = {
  IV: 'IV (intravenous)',
  IM: 'IM (intramuscular)',
  SC: 'SC (subcutaneous)',
  PO: 'PO (oral)',
  TOPICAL: 'Topical',
  INHALED: 'Inhaled',
  INTRA_ARTICULAR: 'Intra-articular',
  OTHER: 'Other',
} as const
export type MedicineRoute = keyof typeof routeLabels

export interface MedicineDose {
  species: MedicineSpecies
  /** For OTHER: which species (e.g. "Donkey"). */
  speciesName: string | null
  /** The dose, or the low end of a range. */
  dose: number
  doseMax: number | null
  unit: DoseUnit
  route: MedicineRoute | null
  frequency: string | null
  notes: string | null
}

export interface Medicine {
  id: string
  name: string
  activeIngredient: string | null
  concentration: number | null
  concentrationUnit: ConcentrationUnit | null
  presentation: string | null
  notes: string | null
  doses: MedicineDose[]
  createdAt: string
  updatedAt: string
}

export type MedicineInput = Omit<Medicine, 'id' | 'createdAt' | 'updatedAt'>

export const speciesText = (dose: Pick<MedicineDose, 'species' | 'speciesName'>) =>
  dose.species === 'OTHER' && dose.speciesName ? dose.speciesName : speciesLabels[dose.species]

const number = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: value < 1 ? 3 : 2 }).format(value)

/** "2.2–4.4 mg/kg" */
export function doseText(dose: Pick<MedicineDose, 'dose' | 'doseMax' | 'unit'>) {
  return `${number(dose.dose)}${dose.doseMax != null ? `–${number(dose.doseMax)}` : ''} ${dose.unit}`
}

export function concentrationText(medicine: Pick<Medicine, 'concentration' | 'concentrationUnit'>) {
  if (medicine.concentration == null || !medicine.concentrationUnit) return null
  return `${number(medicine.concentration)} ${medicine.concentrationUnit}`
}

/**
 * The amount for a body weight, e.g. 2.2 mg/kg × 500 kg = 1,100 mg, and, when
 * the product's strength is in the same unit per ml, the volume to give.
 */
export function doseForWeight(
  dose: Pick<MedicineDose, 'dose' | 'doseMax' | 'unit'>,
  weightKg: number,
  medicine: Pick<Medicine, 'concentration' | 'concentrationUnit'>,
) {
  if (!(weightKg > 0)) return null
  const perKg = dose.unit === 'ml/100kg' ? 1 / 100 : 1
  const unit = dose.unit === 'ml/100kg' ? 'ml' : dose.unit.replace('/kg', '')
  const low = dose.dose * perKg * weightKg
  const high = dose.doseMax != null ? dose.doseMax * perKg * weightKg : null
  const amount = `${number(low)}${high != null ? `–${number(high)}` : ''} ${unit}`

  let volume: string | null = null
  const strength = medicine.concentration
  if (unit !== 'ml' && strength && strength > 0 && medicine.concentrationUnit === `${unit}/ml`) {
    volume = `${number(low / strength)}${high != null ? `–${number(high / strength)}` : ''} ml`
  } else if (unit === 'mg' && strength && strength > 0 && medicine.concentrationUnit === 'mg/tablet') {
    volume = `${number(low / strength)}${high != null ? `–${number(high / strength)}` : ''} tablets`
  }
  return { amount, volume }
}
