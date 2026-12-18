import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { getEvaluation, type EvaluationKind } from './api/evaluations'
import { useAuth } from './auth/hooks'
import AppLayout from './components/AppLayout'
import PublicLayout from './components/PublicLayout'
import { can } from './lib/permissions'
import AccountPage from './pages/app/AccountPage'
import AgendaPage from './pages/app/AgendaPage'
import DashboardPage from './pages/app/DashboardPage'
import EvaluationFormPage from './pages/app/EvaluationFormPage'
import EvaluationReportPage from './pages/app/EvaluationReportPage'
import MedicinesPage from './pages/app/MedicinesPage'
import ProformaPage from './pages/app/ProformaPage'
import ClinicServicesPage from './pages/app/ServicesPage'
import ReproEvaluationPage from './pages/app/ReproEvaluationPage'
import OwnerDetailsPage from './pages/app/OwnerDetailsPage'
import OwnersPage from './pages/app/OwnersPage'
import PatientDetailsPage from './pages/app/PatientDetailsPage'
import PatientsPage from './pages/app/PatientsPage'
import TeamPage from './pages/app/TeamPage'
import LoginPage from './pages/LoginPage'
import HomePage from './pages/public/HomePage'
import ServicesPage from './pages/public/ServicesPage'
import PublicTeamPage from './pages/public/TeamPage'
import TreatmentsPage from './pages/app/TreatmentsPage'
import UnderCarePage from './pages/app/UnderCarePage'

function Dashboard() {
  const { session } = useAuth()
  return <DashboardPage clinicName={session?.clinic.name ?? 'Clinic'} user={session?.user ?? null} />
}

/** A fresh form for each evaluation. */
/** Opens the right form for the evaluation's kind. */
function EvaluationEdit() {
  const { evaluationId } = useParams()
  const [found, setFound] = useState<{ id: string; kind: EvaluationKind } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!evaluationId) return
    let active = true
    getEvaluation(evaluationId)
      .then((evaluation) => active && setFound({ id: evaluation.id, kind: evaluation.kind }))
      .catch(() => active && setFailed(true))
    return () => {
      active = false
    }
  }, [evaluationId])
  if (failed) return <EvaluationFormPage key={evaluationId} />
  if (!found || found.id !== evaluationId) return <p className="text-slate-500">Loading evaluation…</p>
  if (found.kind === 'REHAB_BASELINE') return <EvaluationFormPage key={evaluationId} />
  return <ReproEvaluationPage key={evaluationId} kind={found.kind} evaluationId={evaluationId} />
}

/** A new evaluation; ?kind=SEMEN or EMBRYO for the reproduction forms. */
function EvaluationNew() {
  const [searchParams] = useSearchParams()
  const kind = searchParams.get('kind')
  const patientId = searchParams.get('patientId') ?? undefined
  if (kind === 'SEMEN' || kind === 'EMBRYO') {
    return <ReproEvaluationPage key={`new-${kind}`} kind={kind} {...(patientId ? { initialPatientId: patientId } : {})} />
  }
  return <EvaluationFormPage key="new" />
}

/** Team management is for admins only; others go back to the dashboard. */
function Team() {
  const { session } = useAuth()
  if (!can(session?.user.role, 'manageTeam')) {
    return <Navigate to="/app/dashboard" replace />
  }
  return <TeamPage clinicName={session?.clinic.name ?? 'Clinic'} />
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="team" element={<PublicTeamPage />} />
      </Route>

      <Route path="login" element={<LoginPage />} />

      <Route path="app" element={<AppLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="patients/:patientId" element={<PatientDetailsPage />} />
        <Route path="under-care" element={<UnderCarePage />} />
        <Route path="owners" element={<OwnersPage />} />
        <Route path="owners/:ownerId" element={<OwnerDetailsPage />} />
        <Route path="treatments" element={<TreatmentsPage />} />
        <Route path="medicines" element={<MedicinesPage />} />
        <Route path="services" element={<ClinicServicesPage />} />
        <Route path="proformas/:proformaId" element={<ProformaPage />} />
        <Route path="evaluations/new" element={<EvaluationNew />} />
        <Route path="evaluations/:evaluationId" element={<EvaluationEdit />} />
        <Route path="evaluations/:evaluationId/report" element={<EvaluationReportPage />} />
        <Route path="team" element={<Team />} />
        <Route path="account" element={<AccountPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
