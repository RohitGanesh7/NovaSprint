import { useEffect, useState } from 'react';
import { errorText, planningAPI } from '../../services/api';

// Dates travel as YYYY-MM-DD. They are counted in UTC so no time zone can move them a day.
export const toDay = (text) => Math.round(Date.parse(`${text}T00:00:00Z`) / 86400000);
export const toText = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
export const todayText = () => {
  const now = new Date();
  return toText(Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000));
};
export const DONE = ['completed', 'done', 'closed', 'deployed', 'resolved'];

const usePlanning = () => {
  const [projectId, setProjectId] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    planningAPI.get(projectId)
      .then((res) => { if (live) { setData(res.data); setError(''); } })
      .catch((e) => { if (live) setError(errorText(e)); });
    return () => { live = false; };
  }, [projectId]);

  return { data, error, projectId, setProjectId };
};

export default usePlanning;
