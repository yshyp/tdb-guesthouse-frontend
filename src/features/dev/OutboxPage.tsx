import { useQuery } from '@tanstack/react-query'
import { getOutbox } from '../../api/mockApi'
import { EmptyState, Spinner } from '../../components/Feedback'

/**
 * Developer tool, shown only in `npm run dev`. The mock server cannot really send
 * email or SMS, so this page shows what a devotee would have received.
 * It is deliberately plain English and not translated.
 */
export function OutboxPage() {
  const outbox = useQuery({ queryKey: ['outbox'], queryFn: getOutbox, refetchOnMount: 'always', staleTime: 0 })

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Outbox (development only)</h2>
      <p className="text-sm text-slate-700">
        Messages the mock server has sent. A real system would deliver these through an email and SMS provider.
      </p>
      {outbox.isPending && <Spinner label="Loading messages…" />}
      {outbox.isSuccess && outbox.data.length === 0 && <EmptyState title="No messages yet" hint="Make a booking first." />}
      {outbox.isSuccess && (
        <ul className="space-y-3">
          {outbox.data.map((m) => (
            <li key={m.id} className="rounded-md border border-slate-300 bg-white p-4">
              <p className="text-sm font-medium">
                {m.channel === 'email' ? 'Email' : 'SMS'} to {m.to}
              </p>
              {m.subject && <p className="font-medium">{m.subject}</p>}
              <p className="whitespace-pre-line text-sm text-slate-800">{m.body}</p>
              {m.attachmentUrl && (
                <img src={m.attachmentUrl} alt={`Pass picture attached to message ${m.id}`} className="mt-2 w-60 rounded border border-slate-300" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
