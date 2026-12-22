import { QueryClient } from '@tanstack/react-query'

/**
 * One factory so the app and the tests build the same client. Tests pass
 * `retry: false` so a failure shows up immediately instead of after a retry.
 */
export function createQueryClient(options: { retry?: number | false } = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: options.retry ?? 1,
        refetchOnWindowFocus: false,
      },
    },
  })
}
