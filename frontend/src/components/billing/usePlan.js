import { useEffect, useState } from 'react';
import { billingAPI } from '../../services/api';

export const PLAN_NAMES = { chat: 'Basic', clients: 'Basic', reports: 'Basic', projects: 'Basic', ai: 'Premium' };

// The menu, the banner and the page ask at the same moment: share one answer for a short while.
let cache = { key: null, at: 0, request: null };

export const planStatus = () => {
  const key = localStorage.getItem('token');
  if (cache.key !== key || Date.now() - cache.at > 5000) {
    cache = { key, at: Date.now(), request: billingAPI.status().then((res) => res.data).catch(() => null) };
  }
  return cache.request;
};

/** has(feature) is true until we know the plan leaves it out. The server checks too. */
const usePlan = () => {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    let live = true;
    planStatus().then((data) => { if (live) setInfo(data); });
    return () => { live = false; };
  }, []);

  return { info, has: (feature) => !info?.features || info.features.includes(feature) };
};

export default usePlan;
