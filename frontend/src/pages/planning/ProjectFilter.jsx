import React from 'react';

const ProjectFilter = ({ projects, value, onChange }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Project" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm">
    <option value="">All projects</option>
    {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
  </select>
);

export default ProjectFilter;
