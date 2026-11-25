import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { storeApi } from './storeApi';

/** Read-only flag from the backend (GET /api/mobile/mode). Defaults to read-only until known. */
export function useMode() {
  const q = useQuery({ queryKey: ['mode'], queryFn: storeApi.mode, staleTime: 5 * 60_000, retry: 1 });
  return { readOnly: q.data ? q.data.read_only : true, loaded: !!q.data };
}

export interface JobState { status: string; detail?: string; result?: any; [k: string]: any }

/** Polls GET /api/scrape-status/{id} every 3 s until the job is done or errored. */
export function useJob(jobId: string | null) {
  const [job, setJob] = useState<JobState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef(false);
  useEffect(() => {
    setJob(null); setError(null);
    if (!jobId) return;
    stop.current = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const j = await storeApi.job(jobId);
        if (stop.current) return;
        setJob(j);
        if (j?.status === 'pending' || j?.status === 'running' || j?.status === 'processing') timer = setTimeout(tick, 3000);
      } catch (e: any) {
        if (stop.current) return;
        if (e?.status === 404) setError('Job not found (the server may have restarted).');
        else timer = setTimeout(tick, 5000);
      }
    };
    void tick();
    return () => { stop.current = true; clearTimeout(timer); };
  }, [jobId]);
  const running = !!jobId && !error && (!job || ['pending', 'running', 'processing'].includes(job.status));
  return { job, error, running };
}

/** Tiny debounce for search boxes. */
export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

type Listener = (msg: string) => void;
const listeners = new Set<Listener>();
export const showToast = (msg: string) => listeners.forEach((l) => l(msg));
export function onToast(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; }
