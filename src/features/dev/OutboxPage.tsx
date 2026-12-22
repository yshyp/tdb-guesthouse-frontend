import { useQuery } from '@tanstack/react-query'
import { getOutbox } from '../../api/mockApi'
import { EmptyState, Spinner } from '../../components/Feedback'
import { ui } from '../../components/ui'

/**
 * Developer tool, shown only in `npm run dev`. The mock server cannot really send
 * email or SMS, so this page shows what a devotee would have received.
 * It is deliberately plain English and not translated.
 */
export function OutboxPage() {
  const outbox = useQuery({ queryKey: ['outbox'], queryFn: getOutbox, refetchOnMount: 'always', staleTime: 0 })

  return (
    <div className="space-y-4">
      <h2 className={ui.pageTitle}>Outbox (development only)</h2>
      <p className="max-w-2xl text-sm text-slate-600">
        Messages the mock server has sent. A real system would deliver these through an email and SMS provider.
      </p>
      {outbox.isPending && <Spinner label="Loading messages…" />}
      {outbox.isSuccess && outbox.data.length === 0 && <EmptyState title="No messages yet" hint="Make a booking first." />}
      {outbox.isSuccess && (
        <ul className="max-w-2xl space-y-3">
          {outbox.data.map((m) => (
            <li key={m.id} className={`${ui.panel} p-4 sm:p-5`}>
              <p className="text-sm font-medium text-slate-600">
                {m.channel === 'email' ? 'Email' : 'SMS'} to {m.to}
              </p>
              {m.subject && <p className="mt-2 font-semibold text-slate-900">{m.subject}</p>}
              <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{m.body}</p>
              {m.attachmentUrl && (
                <img src={m.attachmentUrl} alt={`Pass picture attached to message ${m.id}`} className="mt-3 w-56 rounded-md border border-slate-200" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
