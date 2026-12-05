// The series list from LoomSeed, fetched once per visit and shared by every screen.
import { useEffect, useState } from 'react';
import type { Series } from '../shared/series';

type SeriesState = { series: Series[]; loading: boolean; error: string };

let request: Promise<Series[]> | null = null;

const load = (): Promise<Series[]> => {
  if (!request) {
    request = fetch('/api/series')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Series request failed (${res.status})`);
        const body = (await res.json()) as { series: Series[] };
        return body.series;
      })
      .catch((err: unknown) => {
        request = null; // let the next screen try again
        throw err;
      });
  }
  return request;
};

export const useSeries = (): SeriesState => {
  const [state, setState] = useState<SeriesState>({ series: [], loading: true, error: '' });
  useEffect(() => {
    let live = true;
    load().then(
      (series) => { if (live) setState({ series, loading: false, error: '' }); },
      (err: unknown) => {
        console.error('Could not load series', err);
        if (live) setState({ series: [], loading: false, error: "The counter couldn't reach the stamp catalogue. Try reloading." });
      },
    );
    return () => { live = false; };
  }, []);
  return state;
};
