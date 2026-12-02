import { isDegradedApiPayload } from '@/api/fallbacks'
import { useInsuranceSummary, usePermitSummary, usePollutionSummary } from '@/api/data'
import { CounterDialog } from './CounterDialog'

/**
 * The Permit / Insurance / Pollution cards each replay a captured AG Grid
 * dialog, so their figures come from the fixture rather than from the dialog.
 * When the card's own request failed, the dialog must say that the captured
 * `Total Data : 3` is a replay — the cards already print `—` plus a failure
 * sentence, and the dialog cannot keep presenting the same counts as live.
 *
 * The three query hooks are called unconditionally: which one backs the dialog
 * is data, not a hook condition. The dashboard mounts all three cards, so this
 * shares their cache entries instead of issuing new requests.
 */
export type DocumentKind = 'insurance' | 'permit' | 'pollution'

const TITLES: Record<DocumentKind, string> = {
  insurance: 'Insurance Summary',
  permit: 'Permit Summary',
  pollution: 'Pollution Certificate Summary',
}

export function isDocumentKind(key: string): key is DocumentKind {
  return key === 'insurance' || key === 'permit' || key === 'pollution'
}

export function DocumentSummaryDialog({
  kind,
  html,
  onClose,
}: {
  kind: DocumentKind
  html: string
  onClose: () => void
}) {
  const insurance = useInsuranceSummary()
  const permit = usePermitSummary()
  const pollution = usePollutionSummary()
  const payload =
    kind === 'insurance' ? insurance.data : kind === 'permit' ? permit.data : pollution.data
  const dataUnavailable = isDegradedApiPayload(payload)

  return (
    <CounterDialog
      html={html}
      onClose={onClose}
      dataUnavailable={dataUnavailable}
      note={
        dataUnavailable
          ? `— Captured ${TITLES[kind]} figures replayed from this build’s fixture; the request failed, so these counts are not live.`
          : undefined
      }
    />
  )
}
