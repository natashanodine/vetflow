import { useState } from 'react'
import { uploadAttachment } from '../../api/clinic'
import {
  aaepOptions,
  bcsOptions,
  competitionOptions,
  conclusionOptions,
  describeIntervention,
  disciplineOptions,
  durationUnits,
  flexibilityOptions,
  flexibilityTests,
  frequencyOptions,
  functionalLimitations,
  gaitGroups,
  generalPostureItems,
  hasNeuroAbnormality,
  imagingOptions,
  interventionOptions,
  lamenessItems,
  mediaViews,
  muscleGradeOptions,
  muscleRegions,
  musclesNeedingAttention,
  neuroItems,
  neuroOptions,
  newIntervention,
  normalAbnormal,
  painOrRestrictedAreas,
  painScaleOptions,
  palpationRegions,
  posturalAbnormalityItems,
  rehabParameters,
  rehabScoreOptions,
  rehabScoreSummary,
  romJoints,
  romOptions,
  spreadDays,
  weekdayShort,
  yesNo,
  type RehabData,
} from '../../lib/rehabEvaluation'
import {
  ChoiceRow,
  Field,
  ListInput,
  Section,
  Select,
  SidesTable,
  SubHeading,
  Text,
  TextArea,
  inputStyles,
} from './fields'

export type Edit = (change: (draft: RehabData) => void) => void

interface SectionProps {
  data: RehabData
  edit: Edit
  disabled?: boolean
}

// ---------- 1. Patient information (the patient itself is chosen above) ----------

export function InfoFields({ data, edit, disabled }: SectionProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Discipline / intended use">
        <Select
          label="Discipline / intended use"
          value={data.info.discipline}
          options={disciplineOptions}
          onChange={(value) => edit((d) => void (d.info.discipline = value))}
          disabled={disabled}
        />
      </Field>
      {data.info.discipline === 'Other' && (
        <Field label="Other use">
          <Text
            label="Other use"
            value={data.info.disciplineOther}
            onChange={(value) => edit((d) => void (d.info.disciplineOther = value))}
            disabled={disabled}
          />
        </Field>
      )}
      <Field label="Body condition score (1–9)">
        <Select
          label="Body condition score"
          value={data.info.bcs}
          options={bcsOptions}
          onChange={(value) => edit((d) => void (d.info.bcs = value))}
          disabled={disabled}
        />
      </Field>
    </div>
  )
}

// ---------- 2. Medical history ----------

export function HistorySection({ data, edit, disabled }: SectionProps) {
  const history = data.history
  return (
    <Section id="section-2" number={2} title="Medical history">
      <Field label="Primary reason for rehabilitation">
        <TextArea
          label="Primary reason for rehabilitation"
          value={history.primaryReason}
          rows={2}
          onChange={(value) => edit((d) => void (d.history.primaryReason = value))}
          disabled={disabled}
        />
      </Field>
      <div className="grid gap-6 lg:grid-cols-2">
        {(
          [
            ['previousInjuries', 'Previous injuries', '+ Add injury'],
            ['previousSurgeries', 'Previous surgeries', '+ Add surgery'],
            ['previousLameness', 'Previous lameness', '+ Add lameness'],
            ['previousRehab', 'Previous rehabilitation treatments', '+ Add treatment'],
          ] as const
        ).map(([key, label, addLabel]) => (
          <ListInput
            key={key}
            label={label}
            values={history[key]}
            addLabel={addLabel}
            onChange={(values) => edit((d) => void (d.history[key] = values))}
            disabled={disabled}
          />
        ))}
      </div>

      <div className="space-y-2">
        <span className="text-sm font-semibold text-slate-700">Current medications</span>
        <p className="text-xs text-slate-500">
          The patient’s current medications are listed. New ones added here are also saved to
          the patient’s medications.
        </p>
        {history.medications.length === 0 && (
          <p className="text-sm text-slate-500">None.</p>
        )}
        {history.medications.map((medication, index) => (
          <div key={index} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <Text
              label={`Medication ${index + 1} name`}
              value={medication.name}
              placeholder="Medication"
              onChange={(value) => edit((d) => void (d.history.medications[index]!.name = value))}
              disabled={disabled || medication.medicationId !== null}
            />
            <Text
              label={`Medication ${index + 1} dose`}
              value={medication.dose}
              placeholder="Dose"
              onChange={(value) => edit((d) => void (d.history.medications[index]!.dose = value))}
              disabled={disabled || medication.medicationId !== null}
            />
            <Text
              label={`Medication ${index + 1} frequency`}
              value={medication.frequency}
              placeholder="How often"
              onChange={(value) =>
                edit((d) => void (d.history.medications[index]!.frequency = value))
              }
              disabled={disabled || medication.medicationId !== null}
            />
            {medication.medicationId ? (
              <span className="text-xs font-semibold text-teal-700">In patient’s medications</span>
            ) : (
              <button
                type="button"
                aria-label={`Remove medication ${index + 1}`}
                onClick={() => edit((d) => void d.history.medications.splice(index, 1))}
                disabled={disabled}
                className="rounded-lg px-2 py-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
              >
                ✕
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            edit((d) =>
              void d.history.medications.push({ name: '', dose: '', frequency: '', medicationId: null }),
            )
          }
          disabled={disabled}
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          + Add medication
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Current exercise routine">
          <Text
            label="Current exercise routine"
            value={history.exerciseRoutine}
            onChange={(value) => edit((d) => void (d.history.exerciseRoutine = value))}
            disabled={disabled}
          />
        </Field>
        <Field label="Competition / training level">
          <Select
            label="Competition / training level"
            value={history.competitionLevel}
            options={competitionOptions}
            onChange={(value) => edit((d) => void (d.history.competitionLevel = value))}
            disabled={disabled}
          />
        </Field>
        <Field label="Duration of current problem">
          <span className="flex gap-2">
            <input
              type="number"
              min={0}
              aria-label="Duration of current problem"
              value={history.problemDurationValue}
              onChange={(event) =>
                edit((d) => void (d.history.problemDurationValue = event.target.value))
              }
              disabled={disabled}
              className={`${inputStyles} w-24`}
            />
            <Select
              label="Duration unit"
              value={history.problemDurationUnit}
              options={durationUnits}
              placeholder="unit"
              onChange={(value) => edit((d) => void (d.history.problemDurationUnit = value))}
              disabled={disabled}
            />
          </span>
        </Field>
      </div>

      <div className="space-y-2">
        <span className="text-sm font-semibold text-slate-700">
          Previous diagnostic imaging (X-rays, ultrasound, MRI)
        </span>
        {history.imaging.map((imaging, index) => (
          <div key={index} className="grid items-center gap-2 sm:grid-cols-[12rem_10rem_1fr_auto]">
            <Select
              label={`Imaging ${index + 1} type`}
              value={imaging.type}
              options={imagingOptions}
              placeholder="Type…"
              onChange={(value) => edit((d) => void (d.history.imaging[index]!.type = value))}
              disabled={disabled}
            />
            <input
              type="date"
              aria-label={`Imaging ${index + 1} date`}
              value={imaging.date}
              onChange={(event) =>
                edit((d) => void (d.history.imaging[index]!.date = event.target.value))
              }
              disabled={disabled}
              className={inputStyles}
            />
            <Text
              label={`Imaging ${index + 1} findings`}
              value={imaging.findings}
              placeholder="Findings"
              onChange={(value) => edit((d) => void (d.history.imaging[index]!.findings = value))}
              disabled={disabled}
            />
            <button
              type="button"
              aria-label={`Remove imaging ${index + 1}`}
              onClick={() => edit((d) => void d.history.imaging.splice(index, 1))}
              disabled={disabled}
              className="rounded-lg px-2 py-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            edit((d) => void d.history.imaging.push({ type: '', date: '', findings: '' }))
          }
          disabled={disabled}
          className="block text-sm font-semibold text-teal-700 hover:underline"
        >
          + Add imaging
        </button>
      </div>

      <div className="space-y-3">
        <SubHeading>Owner’s observations</SubHeading>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ['ownerPerformance', 'Changes in performance'],
              ['ownerBehavior', 'Changes in behavior'],
              ['ownerStiffness', 'Stiffness'],
              ['ownerMovements', 'Difficulty performing specific movements'],
              ['ownerExerciseIntolerance', 'Exercise intolerance'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label}>
              <Text
                label={label}
                value={history[key]}
                onChange={(value) => edit((d) => void (d.history[key] = value))}
                disabled={disabled}
              />
            </Field>
          ))}
        </div>
      </div>
    </Section>
  )
}

// ---------- 3. Static postural assessment ----------

export function PostureSection({ data, edit, disabled }: SectionProps) {
  return (
    <Section
      id="section-3"
      number={3}
      title="Static postural assessment"
      hint="Horse standing square on a level surface."
    >
      <div className="space-y-2">
        <SubHeading>General posture</SubHeading>
        {generalPostureItems.map(([key, label]) => (
          <ChoiceRow
            key={key}
            label={label}
            options={normalAbnormal}
            value={data.posture.general[key]!}
            onChange={(value) => edit((d) => void (d.posture.general[key] = value))}
            disabled={disabled}
          />
        ))}
      </div>
      <div className="space-y-2">
        <SubHeading>Muscle symmetry and development</SubHeading>
        <SidesTable
          firstColumn="Region"
          rows={muscleRegions}
          values={data.posture.muscles}
          options={muscleGradeOptions}
          onChange={(key, value) => edit((d) => void (d.posture.muscles[key] = value))}
          disabled={disabled}
        />
      </div>
      <div className="space-y-2">
        <SubHeading>Postural abnormalities</SubHeading>
        {posturalAbnormalityItems.map(([key, label]) => (
          <ChoiceRow
            key={key}
            label={label}
            options={yesNo}
            value={data.posture.abnormalities[key]!}
            onChange={(value) => edit((d) => void (d.posture.abnormalities[key] = value))}
            disabled={disabled}
          />
        ))}
      </div>
    </Section>
  )
}

// ---------- 4. Musculoskeletal palpation ----------

export function PalpationSection({ data, edit, disabled }: SectionProps) {
  return (
    <Section
      id="section-4"
      number={4}
      title="Musculoskeletal palpation"
      hint="Muscle tone, symmetry, tenderness, heat, swelling and tissue quality."
    >
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Anatomical region</th>
              <th className="px-3 py-2">Pain response</th>
              <th className="px-3 py-2">Findings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {palpationRegions.map(([key, label]) => {
              const row = data.palpation[key]!
              return (
                <tr key={key}>
                  <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-700">
                    {label}
                  </th>
                  <td className="w-64 px-3 py-2">
                    <Select
                      label={`${label} pain response`}
                      value={row.score}
                      options={painScaleOptions}
                      onChange={(score) => edit((d) => void (d.palpation[key]!.score = score))}
                      disabled={disabled}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Text
                      label={`${label} findings`}
                      value={row.findings}
                      placeholder="Tone, heat, swelling…"
                      onChange={(findings) =>
                        edit((d) => void (d.palpation[key]!.findings = findings))
                      }
                      disabled={disabled}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

// ---------- 5. Joint range of motion ----------

export function RomSection({ data, edit, disabled }: SectionProps) {
  return (
    <Section
      id="section-5"
      number={5}
      title="Joint range of motion (ROM)"
      hint="Active and passive range of motion where appropriate."
    >
      <SidesTable
        firstColumn="Joint / region"
        rows={romJoints}
        values={data.rom}
        options={romOptions}
        onChange={(key, value) => edit((d) => void (d.rom[key] = value))}
        disabled={disabled}
      />
    </Section>
  )
}

// ---------- 6. Gait and movement ----------

export function GaitSection({ data, edit, disabled }: SectionProps) {
  return (
    <Section
      id="section-6"
      number={6}
      title="Gait and movement analysis"
      hint="Straight line and, when safe, circles in both directions."
    >
      {gaitGroups.map((group) => (
        <div key={group.key} className="space-y-2">
          <SubHeading>{group.title}</SubHeading>
          {group.items.map(([key, label, options]) => (
            <ChoiceRow
              key={key}
              label={label}
              options={options}
              value={data.gait[group.key]![key]!}
              onChange={(value) => edit((d) => void (d.gait[group.key]![key] = value))}
              disabled={disabled}
            />
          ))}
        </div>
      ))}
      <div className="space-y-2">
        <SubHeading>Lameness assessment (AAEP scale 0–5)</SubHeading>
        {lamenessItems.map(([key, label]) => (
          <ChoiceRow
            key={key}
            label={label}
            options={aaepOptions}
            value={data.lameness[key]!}
            onChange={(value) => edit((d) => void (d.lameness[key] = value))}
            disabled={disabled}
          />
        ))}
      </div>
    </Section>
  )
}

// ---------- 7. Flexibility and functional testing ----------

export function FlexibilitySection({ data, edit, disabled }: SectionProps) {
  return (
    <Section
      id="section-7"
      number={7}
      title="Flexibility and functional testing"
      hint="Range, symmetry, coordination, resistance and pain response."
    >
      <div className="space-y-3">
        {flexibilityTests.map(([key, label, hasSides]) => {
          const row = data.flexibility[key]!
          return (
            <div
              key={key}
              className="grid items-center gap-2 sm:grid-cols-[minmax(10rem,14rem)_minmax(14rem,20rem)_1fr]"
            >
              <span className="text-sm font-semibold text-slate-700">{label}</span>
              {hasSides ? (
                <span className="grid grid-cols-2 gap-2">
                  <Select
                    label={`${label} left`}
                    value={row.left}
                    options={flexibilityOptions}
                    placeholder="Left…"
                    onChange={(left) => edit((d) => void (d.flexibility[key]!.left = left))}
                    disabled={disabled}
                  />
                  <Select
                    label={`${label} right`}
                    value={row.right}
                    options={flexibilityOptions}
                    placeholder="Right…"
                    onChange={(right) => edit((d) => void (d.flexibility[key]!.right = right))}
                    disabled={disabled}
                  />
                </span>
              ) : (
                <Select
                  label={label}
                  value={row.value}
                  options={flexibilityOptions}
                  onChange={(value) => edit((d) => void (d.flexibility[key]!.value = value))}
                  disabled={disabled}
                />
              )}
              <Text
                label={`${label} note`}
                value={row.note}
                placeholder="Range, symmetry, coordination, resistance, pain"
                onChange={(note) => edit((d) => void (d.flexibility[key]!.note = note))}
                disabled={disabled}
              />
            </div>
          )
        })}
      </div>
    </Section>
  )
}

// ---------- 8. Neurological screening ----------

export function NeuroSection({ data, edit, disabled }: SectionProps) {
  return (
    <Section id="section-8" number={8} title="Neurological and coordination screening">
      {hasNeuroAbnormality(data) && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
          Any neurological abnormality requires further veterinary investigation before
          proceeding with routine rehabilitation.
        </p>
      )}
      <div className="space-y-2">
        {neuroItems.map(([key, label]) => (
          <ChoiceRow
            key={key}
            label={label}
            options={neuroOptions}
            value={data.neuro[key]!}
            onChange={(value) => edit((d) => void (d.neuro[key] = value))}
            disabled={disabled}
          />
        ))}
      </div>
    </Section>
  )
}

// ---------- 9. Rehabilitation-specific assessment ----------

export function ScoresSection({ data, edit, disabled }: SectionProps) {
  const summary = rehabScoreSummary(data)
  return (
    <Section id="section-9" number={9} title="Rehabilitation-specific assessment" hint="Score 0–5">
      <div className="grid gap-3 sm:grid-cols-2">
        {rehabParameters.map(([key, label]) => (
          <Field key={key} label={label}>
            <Select
              label={label}
              value={data.scores[key] ?? ''}
              options={rehabScoreOptions}
              onChange={(value) => edit((d) => void (d.scores[key] = value))}
              disabled={disabled}
            />
          </Field>
        ))}
      </div>
      {summary && (
        <p className="rounded-lg bg-teal-50 px-4 py-3 text-sm text-teal-900">
          Total <strong>{summary.total}</strong> of {summary.max} · average{' '}
          <strong>{summary.average.toFixed(1)}</strong> ({summary.count} of {rehabParameters.length}{' '}
          scored)
        </p>
      )}
    </Section>
  )
}

// ---------- 10. Photographs and videos ----------

export function MediaSection({
  data,
  edit,
  disabled,
  patientId,
}: SectionProps & { patientId: string | null }) {
  const [uploading, setUploading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function upload(key: string, label: string, file: File) {
    if (!patientId) return
    setUploading(key)
    setError(null)
    try {
      const attachment = await uploadAttachment(patientId, {
        file,
        note: `Rehab evaluation – ${label}`,
      })
      edit((d) => {
        d.media[key] = { ...d.media[key]!, done: true, attachmentId: attachment.id, attachmentUrl: attachment.url }
      })
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload the photo')
    } finally {
      setUploading(null)
    }
  }

  return (
    <Section
      id="section-10"
      number={10}
      title="Baseline photographic and video records"
      hint="Standardized photos and videos for future comparison."
    >
      {!patientId && (
        <p className="text-sm text-amber-800">Choose or add the patient first to upload photos.</p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {mediaViews.map(([key, label, kind]) => {
          const entry = data.media[key]!
          return (
            <li key={key} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(12rem,16rem)_1fr]">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={entry.done}
                  onChange={(event) => edit((d) => void (d.media[key]!.done = event.target.checked))}
                  disabled={disabled}
                  className="h-4 w-4 accent-teal-600"
                />
                {label}
              </label>
              {kind === 'photo' ? (
                <div className="flex flex-wrap items-center gap-3">
                  {entry.attachmentUrl && (
                    <a href={entry.attachmentUrl} target="_blank" rel="noreferrer">
                      <img
                        src={entry.attachmentUrl}
                        alt={label}
                        className="h-14 w-20 rounded-md object-cover ring-1 ring-slate-200"
                      />
                    </a>
                  )}
                  <label
                    className={`rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 ${
                      patientId && !disabled ? 'cursor-pointer hover:bg-slate-50' : 'opacity-50'
                    }`}
                  >
                    {uploading === key ? 'Uploading…' : entry.attachmentId ? 'Replace photo' : 'Upload photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      aria-label={`${label} photo`}
                      className="sr-only"
                      disabled={!patientId || disabled || uploading !== null}
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ''
                        if (file) void upload(key, label, file)
                      }}
                    />
                  </label>
                </div>
              ) : (
                <Text
                  label={`${label} video link`}
                  value={entry.link}
                  placeholder="Link to the video (Google Drive, WhatsApp…)"
                  onChange={(link) =>
                    edit((d) => {
                      d.media[key]!.link = link
                      if (link.trim()) d.media[key]!.done = true
                    })
                  }
                  disabled={disabled}
                />
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

// ---------- 11. Clinical assessment and findings ----------

export function FindingsSection({ data, edit, disabled }: SectionProps) {
  const summaries = [
    ['Muscle groups requiring attention', 'From section 4', musclesNeedingAttention(data)],
    ['Areas of pain or restricted mobility', 'From section 5', painOrRestrictedAreas(data)],
    ['Functional limitations', 'From section 7', functionalLimitations(data)],
  ] as const
  return (
    <Section id="section-11" number={11} title="Clinical assessment and findings">
      <div className="grid gap-6 lg:grid-cols-2">
        <ListInput
          label="Primary abnormalities identified"
          values={data.findings.primary}
          numbered
          onChange={(values) => edit((d) => void (d.findings.primary = values))}
          disabled={disabled}
        />
        <ListInput
          label="Secondary abnormalities"
          values={data.findings.secondary}
          numbered
          onChange={(values) => edit((d) => void (d.findings.secondary = values))}
          disabled={disabled}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {summaries.map(([title, source, items]) => (
          <div key={title} className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-bold text-slate-800">{title}</p>
            <p className="text-xs text-slate-500">{source}, filled in automatically</p>
            {items.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Nothing noted.</p>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <Field label="Diagnostic recommendations">
        <TextArea
          label="Diagnostic recommendations"
          value={data.findings.diagnosticRecommendations}
          onChange={(value) => edit((d) => void (d.findings.diagnosticRecommendations = value))}
          disabled={disabled}
        />
      </Field>
    </Section>
  )
}

// ---------- 12. Rehabilitation plan (the sessions are booked from the page) ----------

export function PlanFields({ data, edit, disabled }: SectionProps) {
  const plan = data.plan
  return (
    <>
      <ListInput
        label="Primary rehabilitation goals"
        values={plan.goals}
        numbered
        addLabel="+ Add goal"
        onChange={(values) => edit((d) => void (d.plan.goals = values))}
        disabled={disabled}
      />

      <div className="space-y-3">
        <span className="text-sm font-semibold text-slate-700">Recommended interventions</span>
        {plan.interventions.map((intervention, index) => (
          <div key={index} className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_12rem_auto]">
              <Field label={`Intervention ${index + 1}`}>
                <Select
                  label={`Intervention ${index + 1}`}
                  value={intervention.type}
                  options={interventionOptions}
                  placeholder="Choose…"
                  onChange={(value) => edit((d) => void (d.plan.interventions[index]!.type = value))}
                  disabled={disabled}
                />
              </Field>
              <Field label="Minutes">
                <input
                  type="number"
                  min={5}
                  max={240}
                  step={5}
                  aria-label={`Intervention ${index + 1} minutes`}
                  value={intervention.durationMinutes}
                  onChange={(event) =>
                    edit(
                      (d) =>
                        void (d.plan.interventions[index]!.durationMinutes = Number(event.target.value)),
                    )
                  }
                  disabled={disabled}
                  className={inputStyles}
                />
              </Field>
              <Field label="How often">
                <Select
                  label={`Intervention ${index + 1} how often`}
                  value={intervention.frequency}
                  options={frequencyOptions}
                  placeholder="Choose…"
                  onChange={(value) =>
                    edit((d) => {
                      const item = d.plan.interventions[index]!
                      item.frequency = value
                      item.days = spreadDays(value === 'BIWEEKLY' ? 1 : Number(value) || 0)
                    })
                  }
                  disabled={disabled}
                />
              </Field>
              <button
                type="button"
                aria-label={`Remove intervention ${index + 1}`}
                onClick={() => edit((d) => void d.plan.interventions.splice(index, 1))}
                disabled={disabled}
                className="mb-1 rounded-lg px-2 py-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
              >
                ✕
              </button>
            </div>
            {intervention.type === 'Other' && (
              <Text
                label={`Intervention ${index + 1} name`}
                value={intervention.other}
                placeholder="Which intervention?"
                onChange={(value) => edit((d) => void (d.plan.interventions[index]!.other = value))}
                disabled={disabled}
              />
            )}
            {intervention.frequency && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="mr-1 text-slate-500">Days:</span>
                {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                  const on = intervention.days.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      aria-label={`Intervention ${index + 1} on ${weekdayShort[day]}`}
                      onClick={() =>
                        edit((d) => {
                          const item = d.plan.interventions[index]!
                          item.days = on ? item.days.filter((x) => x !== day) : [...item.days, day]
                        })
                      }
                      disabled={disabled}
                      className={`rounded-full px-2.5 py-1 font-semibold ${
                        on ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {weekdayShort[day]}
                    </button>
                  )
                })}
                {intervention.type && (
                  <span className="ml-2 text-slate-500">{describeIntervention(intervention)}</span>
                )}
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => edit((d) => void d.plan.interventions.push(newIntervention()))}
          disabled={disabled}
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          + Add intervention
        </button>
      </div>

      <Field label="Exercise restrictions">
        <TextArea
          label="Exercise restrictions"
          value={plan.restrictions}
          rows={2}
          onChange={(value) => edit((d) => void (d.plan.restrictions = value))}
          disabled={disabled}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Start date">
          <input
            type="date"
            aria-label="Rehabilitation start date"
            value={plan.startDate}
            onChange={(event) => edit((d) => void (d.plan.startDate = event.target.value))}
            disabled={disabled}
            className={inputStyles}
          />
        </Field>
        <Field label="Session time">
          <input
            type="time"
            step={900}
            aria-label="Session time"
            value={plan.startTime}
            onChange={(event) => edit((d) => void (d.plan.startTime = event.target.value))}
            disabled={disabled}
            className={inputStyles}
          />
        </Field>
        <Field label="Expected rehabilitation period">
          <span className="flex gap-2">
            <input
              type="number"
              min={1}
              max={104}
              aria-label="Expected rehabilitation period"
              value={plan.periodValue}
              onChange={(event) => edit((d) => void (d.plan.periodValue = Number(event.target.value)))}
              disabled={disabled}
              className={`${inputStyles} w-20`}
            />
            <select
              aria-label="Period unit"
              value={plan.periodUnit}
              onChange={(event) =>
                edit((d) => void (d.plan.periodUnit = event.target.value as 'WEEKS' | 'MONTHS'))
              }
              disabled={disabled}
              className={inputStyles}
            >
              <option value="WEEKS">weeks</option>
              <option value="MONTHS">months</option>
            </select>
          </span>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Re-evaluation">
          <select
            aria-label="Re-evaluation"
            value={plan.reEvaluation}
            onChange={(event) =>
              edit((d) => void (d.plan.reEvaluation = event.target.value as RehabData['plan']['reEvaluation']))
            }
            disabled={disabled}
            className={inputStyles}
          >
            <option value="ONCE">One time</option>
            <option value="REPEAT">Repeating</option>
            <option value="NONE">No re-evaluation</option>
          </select>
        </Field>
        {plan.reEvaluation !== 'NONE' && (
          <>
            <Field label={plan.reEvaluation === 'ONCE' ? 'After (weeks)' : 'Every (weeks)'}>
              <input
                type="number"
                min={1}
                max={104}
                aria-label="Re-evaluation weeks"
                value={plan.reEvaluationWeeks}
                onChange={(event) =>
                  edit((d) => void (d.plan.reEvaluationWeeks = Number(event.target.value)))
                }
                disabled={disabled}
                className={inputStyles}
              />
            </Field>
            <Field label="Re-evaluation minutes">
              <input
                type="number"
                min={15}
                max={240}
                step={15}
                aria-label="Re-evaluation minutes"
                value={plan.reEvaluationMinutes}
                onChange={(event) =>
                  edit((d) => void (d.plan.reEvaluationMinutes = Number(event.target.value)))
                }
                disabled={disabled}
                className={inputStyles}
              />
            </Field>
          </>
        )}
      </div>
    </>
  )
}

// ---------- 13. Veterinary conclusion ----------

export function ConclusionSection({ data, edit, disabled }: SectionProps) {
  return (
    <Section id="section-13" number={13} title="Veterinary conclusion">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-slate-700">Initial rehabilitation status</legend>
        {conclusionOptions.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="radio"
              name="conclusionStatus"
              value={option.value}
              checked={data.conclusion.status === option.value}
              onChange={() => edit((d) => void (d.conclusion.status = option.value))}
              disabled={disabled}
              className="h-4 w-4 accent-teal-600"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <Field label="Veterinarian’s comments">
        <TextArea
          label="Veterinarian’s comments"
          value={data.conclusion.comments}
          rows={4}
          onChange={(value) => edit((d) => void (d.conclusion.comments = value))}
          disabled={disabled}
        />
      </Field>
    </Section>
  )
}
