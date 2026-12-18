import { useState } from 'react'
import { updatePatient, uploadAttachment } from '../api/clinic'
import type { Patient } from '../types/clinic'

const MAX_BYTES = 15 * 1024 * 1024

/** A patient's profile picture, or its initial when there's none. */
export function PatientAvatar({
  patient,
  className = 'h-12 w-12 text-lg',
}: {
  patient: Pick<Patient, 'name' | 'photoUrl'>
  className?: string
}) {
  if (patient.photoUrl) {
    return (
      <img
        src={patient.photoUrl}
        alt={`Photo of ${patient.name}`}
        className={`shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm ${className}`}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-teal-50 font-bold text-teal-700 ring-2 ring-white shadow-sm ${className}`}
    >
      {patient.name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

/** The big picture on the patient page, with add / change / remove for vets and admins. */
export default function PatientPhoto({
  patient,
  canEdit,
  onChanged,
}: {
  patient: Patient
  canEdit: boolean
  onChanged: (patient: Patient) => void
}) {
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function upload(file: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG or WebP photo.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Photos must be 15 MB or smaller.')
      return
    }
    setIsBusy(true)
    setError(null)
    try {
      const attachment = await uploadAttachment(patient.id, {
        file,
        note: 'Profile picture',
      })
      onChanged(await updatePatient(patient.id, { photoAttachmentId: attachment.id }))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload the photo')
    } finally {
      setIsBusy(false)
    }
  }

  async function remove() {
    if (
      !window.confirm(
        `Remove ${patient.name}’s profile picture? The file stays in the patient’s files.`,
      )
    ) {
      return
    }
    setIsBusy(true)
    setError(null)
    try {
      onChanged(await updatePatient(patient.id, { photoAttachmentId: null }))
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Unable to remove the photo')
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <PatientAvatar
        patient={patient}
        className={`h-28 w-28 text-4xl ${isBusy ? 'opacity-50' : ''}`}
      />
      {canEdit && (
        <div className="flex items-center gap-3 text-xs font-semibold">
          <label
            className={`text-teal-700 ${isBusy ? 'opacity-50' : 'cursor-pointer hover:underline'}`}
          >
            {isBusy ? 'Saving…' : patient.photoUrl ? 'Change photo' : 'Add photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label={patient.photoUrl ? 'Change photo' : 'Add photo'}
              className="sr-only"
              disabled={isBusy}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void upload(file)
              }}
            />
          </label>
          {patient.photoUrl && !isBusy && (
            <button
              type="button"
              onClick={() => void remove()}
              className="text-red-700 hover:underline"
            >
              Remove
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="max-w-40 text-center text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
