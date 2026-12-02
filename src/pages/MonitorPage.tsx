import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CSSProperties, ReactNode } from 'react'
import { useApiMonitor, useFixtureManifest, useQueryCache } from '@/api/useApiMonitor'
import { percentile, resetMonitorStore, type FailureKind } from '@/api/monitor'
import { verifyFixtureFiles } from '@/api/fixtures'

function fmtTime(ms: number): string {
  if (!ms) return '—'
  return new Date(ms).toLocaleTimeString()
}

function fmtBytes(bytes: number): string {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const FAILURE_COLOR: Record<FailureKind, string> = {
  http: '#FC2A3D',
  network: '#B45309',
  aborted: '#6b7280',
}

/** Short, cause-accurate label. Never "MSW 404" for a request MSW never saw. */
function failureLabel(kind: FailureKind | undefined): string {
  if (kind === 'http') return 'HTTP error'
  if (kind === 'network') return 'Network error'
  if (kind === 'aborted') return 'Aborted'
  return '—'
}

function Badge({ children, color }: { children: ReactNode; color: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        color: '#fff',
        background: color,
      }}
    >
      {children}
    </span>
  )
}

const METHOD_COLOR: Record<string, string> = {
  GET: '#164EA4',
  POST: '#349C42',
  PUT: '#B45309',
  PATCH: '#7C3AED',
  DELETE: '#FC2A3D',
}

type Tab = 'endpoints' | 'requests' | 'cache' | 'fixtures' | 'gaps'

interface VerifyState {
  running: boolean
  checked: number
  total: number
  missing: string[]
  error?: string
}

export default function MonitorPage() {
  const {
    requests,
    endpoints,
    overflow,
    totalRequests,
    totalErrors,
    totalHttpErrors,
    totalNetworkErrors,
    totalAborted,
    totalMisses,
    version,
    startedAt,
  } = useApiMonitor()
  const cache = useQueryCache()
  const { result: fixtures, reload: reloadFixtures } = useFixtureManifest()
  const [tab, setTab] = useState<Tab>('endpoints')
  const [filter, setFilter] = useState('')
  const [verify, setVerify] = useState<VerifyState | null>(null)
  const verifyAbort = useRef<AbortController | null>(null)

  // Cancel an in-flight fixture sweep on unmount: leaving 564 checks running
  // while the next route paints is both pointless and a main-thread cost.
  useEffect(
    () => () => {
      verifyAbort.current?.abort()
      verifyAbort.current = null
    },
    [],
  )

  const gaps = endpoints.filter((e) => e.misses > 0 || e.errors > 0 || e.aborted > 0)
  const latencies = useMemo(() => requests.map((r) => r.durationMs), [requests])
  const avgLatency = useMemo(
    () => (latencies.length ? Math.round(latencies.reduce((a, ms) => a + ms, 0) / latencies.length) : 0),
    [latencies],
  )
  const p50 = useMemo(() => percentile(latencies, 50), [latencies])
  const p95 = useMemo(() => percentile(latencies, 95), [latencies])

  // Aborted requests are not evidence of health either way: they are excluded
  // from the failure totals, and a session with nothing but aborts has run no
  // completed check at all - so it must not claim "Healthy".
  const completed = totalRequests - totalAborted
  const healthColor =
    completed === 0 ? '#6b7280' : totalErrors === 0 ? '#349C42' : totalErrors < 5 ? '#FFC727' : '#FC2A3D'
  const healthLabel =
    completed === 0
      ? totalAborted > 0
        ? 'No completed checks'
        : 'No checks run yet'
      : totalErrors === 0
        ? 'Healthy'
        : totalErrors < 5
          ? 'Degraded'
          : 'Unhealthy'

  const query = filter.trim().toLowerCase()
  const sortedEndpoints = useMemo(
    () =>
      [...endpoints]
        .filter((e) => !query || e.key.toLowerCase().includes(query) || e.fixture.toLowerCase().includes(query))
        .sort((a, b) => b.lastAt - a.lastAt),
    [endpoints, query],
  )
  const sortedRequests = useMemo(
    () =>
      [...requests]
        .reverse()
        .filter((r) => !query || r.url.toLowerCase().includes(query) || r.fixture.toLowerCase().includes(query)),
    [requests, query],
  )
  const fixtureRows = useMemo(() => {
    if (!fixtures?.ok) return []
    return Object.entries(fixtures.entries)
      .filter(([key, entry]) => !query || key.toLowerCase().includes(query) || entry.file.toLowerCase().includes(query))
      .sort((a, b) => a[0].localeCompare(b[0]))
  }, [fixtures, query])

  const runVerify = async () => {
    if (!fixtures?.ok) return
    verifyAbort.current?.abort()
    const controller = new AbortController()
    verifyAbort.current = controller
    setVerify({ running: true, checked: 0, total: 0, missing: [] })
    const res = await verifyFixtureFiles(
      fixtures.entries,
      (checked, total) => {
        if (controller.signal.aborted) return
        setVerify((prev) => (prev ? { ...prev, checked, total } : prev))
      },
      controller.signal,
    )
    // The page is gone (or another sweep replaced this one): never write state
    // into an unmounted tree.
    if (controller.signal.aborted || verifyAbort.current !== controller) return
    verifyAbort.current = null
    setVerify({ running: false, checked: res.checked, total: res.total, missing: res.missing, error: res.error })
  }

  const th: CSSProperties = {
    textAlign: 'left',
    padding: '8px 10px',
    fontSize: 12,
    fontWeight: 600,
    color: '#fff',
    background: '#164EA4',
    whiteSpace: 'nowrap',
    position: 'sticky',
    top: 0,
  }
  const td: CSSProperties = {
    padding: '6px 10px',
    fontSize: 12,
    borderBottom: '1px solid #e5e7eb',
    whiteSpace: 'nowrap',
  }
  const panel: CSSProperties = {
    background: '#fff',
    borderRadius: 12,
    overflow: 'auto',
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
  }
  const smallButton: CSSProperties = {
    padding: '6px 12px',
    borderRadius: 6,
    border: '1px solid #d1d5db',
    background: '#fff',
    cursor: 'pointer',
    fontSize: 12,
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'endpoints', label: `Endpoints (${endpoints.length})` },
    { key: 'requests', label: `Recent requests (${requests.length})` },
    { key: 'cache', label: `Query cache (${cache.length})` },
    { key: 'fixtures', label: `Fixtures (${fixtures?.count ?? 0})` },
    { key: 'gaps', label: `Coverage gaps (${gaps.length})` },
  ]

  return (
    <div style={{ minHeight: '100vh', background: '#F7F8FA', fontFamily: 'Inter, system-ui, sans-serif', color: '#181d1f' }}>
      {/* First tab stop: this route renders outside AppShell, so it has to own
          the skip link. Same class and target as the shell's. */}
      <a className="neo-skip-link" href="#main-content">
        Skip to main content
      </a>
      <header
        style={{
          background: '#fff',
          borderBottom: '1px solid #e5e7eb',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* This route has no AppShell, so it also has to own the document's
            only <h1>. It is visually hidden; the page title below is the h2. */}
        <h1 className="sr-only">Monitor</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 8, background: '#FFC727', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#181d1f' }}>
            N
          </div>
          <div>
            {/* `margin: 0` keeps the h2's UA margins from shifting the header
                box — the element previously styled as a plain div. */}
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Monitor</h2>
            <div style={{ fontSize: 12, color: 'rgba(17,24,28,0.5)' }}>
              Live request tracking &amp; fixture coverage · session started {fmtTime(startedAt)}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span data-testid="monitor-health">
            <Badge color={healthColor}>{healthLabel}</Badge>
          </span>
          <button onClick={() => resetMonitorStore()} style={smallButton}>
            Reset
          </button>
          <Link
            to="/dashboard"
            // Leaving mid-verify must release the dev server's connection slots
            // *before* the next route renders: 564 queued HEAD/GET checks would
            // otherwise keep the dashboard's own API request waiting.
            onClick={() => verifyAbort.current?.abort()}
            style={{ fontSize: 12, color: '#164EA4', textDecoration: 'none' }}
          >
            ← Back to app
          </Link>
        </div>
      </header>

      {/* Skip-link target. Focusable but not a tab stop (<main tabindex="-1">
          keeps the focus ring suppressed via index.css). */}
      <main id="main-content" tabIndex={-1} style={{ padding: 24, maxWidth: 1400, margin: '0 auto' }}>
        {/* KPI tiles */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 16, marginBottom: 24 }}>
          {[
            { label: 'Total requests', value: totalRequests, color: '#164EA4', hint: undefined as string | undefined },
            { label: 'Endpoints', value: endpoints.length, color: '#349C42', hint: undefined },
            {
              label: 'Errors',
              value: totalErrors,
              color: totalErrors ? '#FC2A3D' : '#349C42',
              hint: totalErrors ? `${totalHttpErrors} HTTP · ${totalNetworkErrors} network` : 'HTTP ≥ 400 or fetch rejection',
            },
            {
              label: 'Aborted',
              value: totalAborted,
              color: '#6b7280',
              hint: 'cancelled; not counted as errors',
            },
            { label: 'Fixture misses', value: totalMisses, color: totalMisses ? '#FC2A3D' : '#349C42', hint: undefined },
            { label: 'p50 latency (ms)', value: p50, color: '#B45309', hint: undefined },
            { label: 'p95 latency (ms)', value: p95, color: '#B45309', hint: undefined },
          ].map((t) => (
            <div key={t.label} style={{ background: '#fff', borderRadius: 12, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
              <div style={{ fontSize: 12, color: 'rgba(17,24,28,0.5)' }}>{t.label}</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: t.color, marginTop: 4 }}>{t.value}</div>
              {t.hint && <div style={{ fontSize: 11, color: 'rgba(17,24,28,0.45)', marginTop: 2 }}>{t.hint}</div>}
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              // These are mutually exclusive view switches. `aria-pressed`
              // exposes which view is current; they are plain buttons rather
              // than role=tab because a tablist would also owe arrow-key
              // navigation and a tabpanel relationship.
              aria-pressed={tab === t.key}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                background: tab === t.key ? '#FFC727' : '#fff',
                color: tab === t.key ? '#181d1f' : 'rgba(17,24,28,0.6)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
              }}
            >
              {t.label}
            </button>
          ))}
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter by path, fixture or URL…"
            aria-label="Filter monitor rows"
            style={{
              marginLeft: 'auto',
              minWidth: 260,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid #e5e7eb',
              background: '#fff',
              fontSize: 12,
            }}
          />
        </div>

        {/* Endpoints table */}
        {tab === 'endpoints' && (
          <div style={panel}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>Method</th>
                  <th style={th}>Path</th>
                  <th style={th}>Fixture</th>
                  <th style={th}>Hits</th>
                  <th style={th}>Errors</th>
                  <th style={th}>Misses</th>
                  <th style={th}>Avg ms</th>
                  <th style={th}>p50</th>
                  <th style={th}>p95</th>
                  <th style={th}>Min/Max</th>
                  <th style={th}>Last status</th>
                  <th style={th}>Last error</th>
                  <th style={th}>Last at</th>
                </tr>
              </thead>
              <tbody>
                {sortedEndpoints.length === 0 && (
                  <tr>
                    <td colSpan={13} style={{ ...td, textAlign: 'center', color: 'rgba(17,24,28,0.5)' }}>
                      {endpoints.length === 0
                        ? 'No requests recorded yet — visit a page in the app first.'
                        : 'No endpoint matches the filter.'}
                    </td>
                  </tr>
                )}
                {sortedEndpoints.map((e) => (
                  <tr key={e.key}>
                    <td style={td}>
                      <Badge color={METHOD_COLOR[e.method] ?? '#6b7280'}>{e.method}</Badge>
                    </td>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{e.path}</td>
                    <td style={{ ...td, fontFamily: 'monospace', color: e.fixture === 'MISS' ? '#FC2A3D' : undefined }}>{e.fixture}</td>
                    <td style={td}>{e.hits}</td>
                    <td style={{ ...td, color: e.errors > 0 ? '#FC2A3D' : undefined }}>{e.errors}</td>
                    <td style={{ ...td, color: e.misses > 0 ? '#FC2A3D' : undefined }}>{e.misses}</td>
                    <td style={td}>{e.avgMs}</td>
                    <td style={td}>{e.p50Ms}</td>
                    <td style={td}>{e.p95Ms}</td>
                    <td style={td}>{e.minMs}/{e.maxMs}</td>
                    <td style={{ ...td, color: e.lastStatus >= 400 || (e.lastStatus === 0 && e.lastFailure === 'network') ? '#FC2A3D' : undefined }}>
                      {e.lastStatus === 0 ? (e.lastFailure === 'aborted' ? 'aborted' : 'no response') : e.lastStatus}
                    </td>
                    <td
                      style={{ ...td, whiteSpace: 'normal', minWidth: 180, maxWidth: 320 }}
                      title={e.lastFailure ? `${failureLabel(e.lastFailure)}: ${e.lastError ?? 'no message recorded'}` : undefined}
                    >
                      {e.lastFailure ? (
                        <>
                          <Badge color={FAILURE_COLOR[e.lastFailure]}>{failureLabel(e.lastFailure)}</Badge>{' '}
                          <span style={{ color: 'rgba(17,24,28,0.7)' }}>{e.lastError ?? 'no message recorded'}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td style={td}>{fmtTime(e.lastAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Recent requests */}
        {tab === 'requests' && (
          <div style={panel}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>#</th>
                  <th style={th}>Time</th>
                  <th style={th}>Method</th>
                  <th style={th}>URL</th>
                  <th style={th}>Fixture</th>
                  <th style={th}>Status</th>
                  <th style={th}>Cause</th>
                  <th style={th}>Error</th>
                  <th style={th}>ms</th>
                </tr>
              </thead>
              <tbody>
                {sortedRequests.length === 0 && (
                  <tr>
                    <td colSpan={9} style={{ ...td, textAlign: 'center', color: 'rgba(17,24,28,0.5)' }}>
                      {requests.length === 0 ? 'No requests recorded yet.' : 'No request matches the filter.'}
                    </td>
                  </tr>
                )}
                {sortedRequests.map((r) => (
                  <tr key={r.id}>
                    <td style={td}>{r.id}</td>
                    <td style={td}>{fmtTime(r.timestamp)}</td>
                    <td style={td}>
                      <Badge color={METHOD_COLOR[r.method] ?? '#6b7280'}>{r.method}</Badge>
                    </td>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{r.url}</td>
                    <td style={{ ...td, fontFamily: 'monospace', color: r.fixture === 'MISS' ? '#FC2A3D' : undefined }}>{r.fixture}</td>
                    <td style={{ ...td, color: r.failure === 'http' || r.failure === 'network' ? '#FC2A3D' : undefined }}>
                      {r.status === 0 ? (r.failure === 'aborted' ? 'aborted' : 'no response') : r.status}
                    </td>
                    <td style={td}>
                      {r.failure ? <Badge color={FAILURE_COLOR[r.failure]}>{failureLabel(r.failure)}</Badge> : '—'}
                    </td>
                    <td
                      style={{ ...td, whiteSpace: 'normal', minWidth: 200, maxWidth: 380, fontFamily: 'monospace', color: r.failure ? '#991B1B' : undefined }}
                      title={r.error}
                    >
                      {r.error ?? '—'}
                    </td>
                    <td style={td}>{r.durationMs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Query cache */}
        {tab === 'cache' && (
          <div style={panel}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>Query key</th>
                  <th style={th}>State</th>
                  <th style={th}>Fetch status</th>
                  <th style={th}>Observers</th>
                  <th style={th}>Updated at</th>
                  <th style={th}>Error</th>
                </tr>
              </thead>
              <tbody>
                {cache.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ ...td, textAlign: 'center', color: 'rgba(17,24,28,0.5)' }}>
                      No cached queries yet.
                    </td>
                  </tr>
                )}
                {cache.map((q) => (
                  <tr key={q.key}>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{q.key}</td>
                    <td style={td}>
                      <Badge color={q.state === 'fresh' ? '#349C42' : q.state === 'stale' ? '#FFC727' : q.state === 'error' ? '#FC2A3D' : '#164EA4'}>
                        {q.state}
                      </Badge>
                    </td>
                    <td style={td}>{q.fetchStatus}</td>
                    <td style={td}>{q.observers}</td>
                    <td style={td}>{fmtTime(q.updatedAt)}</td>
                    <td style={{ ...td, color: '#FC2A3D' }}>{q.error ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Fixtures */}
        {tab === 'fixtures' && (
          <div style={{ ...panel, overflow: 'visible' }}>
            <div style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderBottom: '1px solid #e5e7eb' }}>
              {fixtures?.ok ? (
                <div style={{ fontSize: 13 }}>
                  <strong>{fixtures.count}</strong> fixtures · <strong>{fmtBytes(fixtures.totalBytes)}</strong> · loaded{' '}
                  {fmtTime(fixtures.loadedAt)}
                </div>
              ) : (
                <div style={{ fontSize: 13, color: '#FC2A3D' }}>
                  {fixtures ? fixtures.error : 'Loading manifest…'}
                </div>
              )}
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                <button
                  style={smallButton}
                  onClick={() => {
                    // A sweep started against the old manifest would otherwise
                    // finish later and report its result over the new one.
                    verifyAbort.current?.abort()
                    verifyAbort.current = null
                    setVerify(null)
                    reloadFixtures()
                  }}
                >
                  Reload manifest
                </button>
                <button
                  style={{ ...smallButton, opacity: verify?.running || !fixtures?.ok ? 0.5 : 1 }}
                  disabled={verify?.running || !fixtures?.ok}
                  aria-busy={verify?.running}
                  onClick={runVerify}
                >
                  {verify?.running ? `Verifying… ${verify.checked}/${verify.total || '?'}` : 'Verify files'}
                </button>
              </div>
            </div>
            {verify && !verify.running && (
              <div
                role="status"
                style={{
                  padding: '12px 16px',
                  fontSize: 13,
                  background: verify.missing.length === 0 ? '#F0FDF4' : '#FEF2F2',
                  color: verify.missing.length === 0 ? '#166534' : '#991B1B',
                  borderBottom: '1px solid #e5e7eb',
                }}
              >
                {verify.error
                  ? `Verification failed: ${verify.error}`
                  : verify.missing.length === 0
                    ? `✓ All ${verify.checked} fixture files are served.`
                    : `${verify.missing.length} of ${verify.total} files missing: ${verify.missing.slice(0, 8).join(', ')}${verify.missing.length > 8 ? '…' : ''}`}
              </div>
            )}
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>Request key</th>
                  <th style={th}>Method</th>
                  <th style={th}>File</th>
                  <th style={th}>Size</th>
                </tr>
              </thead>
              <tbody>
                {fixtureRows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ ...td, textAlign: 'center', color: 'rgba(17,24,28,0.5)' }}>
                      {fixtures?.ok ? 'No fixture matches the filter.' : 'No manifest loaded.'}
                    </td>
                  </tr>
                )}
                {fixtureRows.map(([key, entry]) => (
                  <tr key={key}>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{key}</td>
                    <td style={td}>
                      <Badge color={METHOD_COLOR[entry.method] ?? '#6b7280'}>{entry.method}</Badge>
                    </td>
                    <td style={{ ...td, fontFamily: 'monospace' }}>{entry.file}</td>
                    <td style={td}>{entry.bytes ? fmtBytes(entry.bytes) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Coverage gaps */}
        {tab === 'gaps' && (
          <div style={{ background: '#fff', borderRadius: 12, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
            {gaps.length === 0 ? (
              <div style={{ color: totalRequests ? '#349C42' : 'rgba(17,24,28,0.5)', fontWeight: 600 }}>
                {totalRequests
                  ? '✓ No coverage gaps — every requested endpoint matched a usable fixture and no request failed.'
                  : 'No requests recorded yet — nothing to check.'}
              </div>
            ) : (
              <>
                <div style={{ color: '#FC2A3D', fontWeight: 600, marginBottom: 12 }}>
                  {gaps.length} endpoint(s) with a fixture miss or a failed request:
                </div>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {gaps.map((g) => (
                    <li key={g.key} style={{ marginBottom: 8, fontFamily: 'monospace', fontSize: 13, whiteSpace: 'normal' }}>
                      <strong>{g.key}</strong> — {g.misses} fixture miss(es), {g.httpErrors} HTTP error(s),{' '}
                      {g.networkErrors} network error(s), {g.aborted} aborted · last status{' '}
                      {g.lastStatus === 0 ? 'none' : g.lastStatus}
                      {g.lastFailure && (
                        <>
                          {' '}
                          · last error{' '}
                          <span style={{ color: FAILURE_COLOR[g.lastFailure] }}>
                            {failureLabel(g.lastFailure).toLowerCase()}
                          </span>
                          {g.lastError ? `: ${g.lastError}` : ''}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div style={{ marginTop: 16, fontSize: 12, color: 'rgba(17,24,28,0.5)' }}>
              To fix a gap: capture the response from <code>neotrack_offline/_backend-data</code>, add it to the mock pipeline, and re-run <code>npm run mock:api</code>.
            </div>
          </div>
        )}

        <div style={{ marginTop: 12, fontSize: 11, color: 'rgba(17,24,28,0.4)' }}>
          store v{version} · avg {avgLatency} ms · {overflow} request(s) dropped from the bounded log
          {totalAborted > 0 ? ` · ${totalAborted} aborted (excluded from errors)` : ''} · persisted in sessionStorage
        </div>
      </main>
    </div>
  )
}
