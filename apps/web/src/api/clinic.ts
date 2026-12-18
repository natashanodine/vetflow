import { jsonRequest, request } from './http'
import type { Proforma, ProformaInput, ServiceItem, ServiceItemInput } from '../lib/billing'
import type { Medicine, MedicineInput } from '../lib/medicines'
import type {
  ActiveMedication,
  Attachment,
  CreateOwnerInput,
  CreatePatientInput,
  MedicalRecord,
  MedicalRecordInput,
  Medication,
  MedicationInput,
  Owner,
  Patient,
  PatientVaccinations,
  PatientVaccinesDue,
  UpdateOwnerInput,
  UpdatePatientInput,
  Vaccination,
  VaccinationInput,
  VaccineType,
  VaccineTypeInput,
} from '../types/clinic'

const clinicApiBase = '/api/clinic'

function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(`${clinicApiBase}${path}`, init)
}

function deleteRequest(path: string): Promise<void> {
  return request<void>(`${clinicApiBase}${path}`, { method: 'DELETE' })
}

export function getOwners(): Promise<Owner[]> {
  return apiRequest<Owner[]>('/owners')
}

export function getOwnerById(ownerId: string): Promise<Owner> {
  return apiRequest<Owner>(`/owners/${ownerId}`)
}

export function getPatients(): Promise<Patient[]> {
  return apiRequest<Patient[]>('/patients')
}

export function getPatientById(patientId: string): Promise<Patient> {
  return apiRequest<Patient>(`/patients/${patientId}`)
}

export function createOwner(input: CreateOwnerInput): Promise<Owner> {
  return apiRequest<Owner>('/owners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function createPatient(
  ownerId: string,
  input: CreatePatientInput,
): Promise<Patient> {
  return apiRequest<Patient>(`/owners/${ownerId}/patients`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function createOwnerWithPatient(
  owner: CreateOwnerInput,
  patient: CreatePatientInput,
): Promise<Patient> {
  return apiRequest<Patient>('/patients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner, patient }),
  })
}

export function getAttachments(
  patientId: string,
  appointmentId?: string,
): Promise<Attachment[]> {
  const query = appointmentId
    ? `?appointmentId=${encodeURIComponent(appointmentId)}`
    : ''
  return apiRequest<Attachment[]>(`/patients/${patientId}/attachments${query}`)
}

export function uploadAttachment(
  patientId: string,
  input: { file: File; note?: string; appointmentId?: string },
): Promise<Attachment> {
  const body = new FormData()
  body.set('file', input.file)
  if (input.note) body.set('note', input.note)
  if (input.appointmentId) body.set('appointmentId', input.appointmentId)

  return apiRequest<Attachment>(`/patients/${patientId}/attachments`, {
    method: 'POST',
    body,
  })
}

export function deleteAttachment(attachmentId: string): Promise<void> {
  return deleteRequest(`/attachments/${attachmentId}`)
}

export function updateOwner(
  ownerId: string,
  input: UpdateOwnerInput,
): Promise<Owner> {
  return apiRequest<Owner>(`/owners/${ownerId}`, jsonRequest('PATCH', input))
}

export function updatePatient(
  patientId: string,
  input: UpdatePatientInput,
): Promise<Patient> {
  return apiRequest<Patient>(
    `/patients/${patientId}`,
    jsonRequest('PATCH', input),
  )
}

/** Deletes an owner and all of their patients, with every record and file. */
export function deleteOwner(ownerId: string): Promise<void> {
  return deleteRequest(`/owners/${ownerId}`)
}

export function deletePatient(patientId: string): Promise<void> {
  return deleteRequest(`/patients/${patientId}`)
}

export function getMedicalRecords(patientId: string): Promise<MedicalRecord[]> {
  return apiRequest<MedicalRecord[]>(`/patients/${patientId}/records`)
}

export function createMedicalRecord(
  patientId: string,
  input: MedicalRecordInput,
): Promise<MedicalRecord> {
  return apiRequest<MedicalRecord>(
    `/patients/${patientId}/records`,
    jsonRequest('POST', input),
  )
}

export function updateMedicalRecord(
  recordId: string,
  input: MedicalRecordInput,
): Promise<MedicalRecord> {
  return apiRequest<MedicalRecord>(
    `/records/${recordId}`,
    jsonRequest('PATCH', input),
  )
}

export function deleteMedicalRecord(recordId: string): Promise<void> {
  return deleteRequest(`/records/${recordId}`)
}


export function getMedications(patientId: string): Promise<Medication[]> {
  return apiRequest<Medication[]>(`/patients/${patientId}/medications`)
}

/** Every patient's current medications. */
export function getActiveMedications(): Promise<ActiveMedication[]> {
  return apiRequest<ActiveMedication[]>('/medications/active')
}

export function createMedication(
  patientId: string,
  input: MedicationInput & { name: string; startDate: string },
): Promise<Medication> {
  return apiRequest<Medication>(`/patients/${patientId}/medications`, jsonRequest('POST', input))
}

export function updateMedication(medicationId: string, input: MedicationInput): Promise<Medication> {
  return apiRequest<Medication>(`/medications/${medicationId}`, jsonRequest('PATCH', input))
}

export function deleteMedication(medicationId: string): Promise<void> {
  return deleteRequest(`/medications/${medicationId}`)
}

/** The clinic's vaccine list. */
export function getVaccineTypes(): Promise<VaccineType[]> {
  return apiRequest<VaccineType[]>('/vaccines')
}

export function createVaccineType(
  input: VaccineTypeInput & { name: string; repeats: boolean },
): Promise<VaccineType> {
  return apiRequest<VaccineType>('/vaccines', jsonRequest('POST', input))
}

export function updateVaccineType(vaccineId: string, input: VaccineTypeInput): Promise<VaccineType> {
  return apiRequest<VaccineType>(`/vaccines/${vaccineId}`, jsonRequest('PATCH', input))
}

export function deleteVaccineType(vaccineId: string): Promise<void> {
  return deleteRequest(`/vaccines/${vaccineId}`)
}

/** A patient's vaccinations, newest first, with what's overdue or due soon. */
export function getVaccinations(patientId: string): Promise<PatientVaccinations> {
  return apiRequest<PatientVaccinations>(`/patients/${patientId}/vaccinations`)
}

/** Patients with vaccines overdue or due within the next month. */
export function getVaccinesDue(): Promise<PatientVaccinesDue[]> {
  return apiRequest<PatientVaccinesDue[]>('/vaccinations/due')
}

export function createVaccination(patientId: string, input: VaccinationInput): Promise<Vaccination> {
  return apiRequest<Vaccination>(`/patients/${patientId}/vaccinations`, jsonRequest('POST', input))
}

export function deleteVaccination(vaccinationId: string): Promise<void> {
  return deleteRequest(`/vaccinations/${vaccinationId}`)
}

/** The clinic's medicines catalog, with doses per species. */
export function getMedicines(): Promise<Medicine[]> {
  return apiRequest<Medicine[]>('/medicines')
}

export function createMedicine(input: MedicineInput): Promise<Medicine> {
  return apiRequest<Medicine>('/medicines', jsonRequest('POST', input))
}

export function updateMedicine(medicineId: string, input: Partial<MedicineInput>): Promise<Medicine> {
  return apiRequest<Medicine>(`/medicines/${medicineId}`, jsonRequest('PATCH', input))
}

export function deleteMedicine(medicineId: string): Promise<void> {
  return deleteRequest(`/medicines/${medicineId}`)
}

/** The services the clinic charges for, with their prices. */
export function getServiceItems(): Promise<ServiceItem[]> {
  return apiRequest<ServiceItem[]>('/services')
}

export function createServiceItem(input: ServiceItemInput): Promise<ServiceItem> {
  return apiRequest<ServiceItem>('/services', jsonRequest('POST', input))
}

export function updateServiceItem(serviceId: string, input: Partial<ServiceItemInput>): Promise<ServiceItem> {
  return apiRequest<ServiceItem>(`/services/${serviceId}`, jsonRequest('PATCH', input))
}

export function deleteServiceItem(serviceId: string): Promise<void> {
  return deleteRequest(`/services/${serviceId}`)
}

export function getProformas(): Promise<Proforma[]> {
  return apiRequest<Proforma[]>('/proformas')
}

export function getProforma(proformaId: string): Promise<Proforma> {
  return apiRequest<Proforma>(`/proformas/${proformaId}`)
}

export function createProforma(input: ProformaInput): Promise<Proforma> {
  return apiRequest<Proforma>('/proformas', jsonRequest('POST', input))
}

export function deleteProforma(proformaId: string): Promise<void> {
  return deleteRequest(`/proformas/${proformaId}`)
}
