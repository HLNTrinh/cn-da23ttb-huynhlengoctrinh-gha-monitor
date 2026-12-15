import { useEffect, useState } from 'react';
import { getRuns } from '../services/workflowApi.js';

export default function useWorkflowRuns(params = '') {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  useEffect(() => {
    let active = true;
    let timer;
    setState((current) => ({ ...current, loading: true, error: '' }));

    async function refresh() {
      try {
        const data = await getRuns(params);
        if (active) setState({ data, loading: false, error: '' });
      } catch (error) {
        if (active) {
          setState((current) => ({ ...current, loading: false, error: error.message }));
        }
      } finally {
        if (active) timer = window.setTimeout(refresh, 15000);
      }
    }

    refresh();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [params]);
  return state;
}
