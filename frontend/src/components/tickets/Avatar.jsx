import React from 'react';

const COLORS = ['bg-blue-600', 'bg-emerald-600', 'bg-purple-600', 'bg-orange-600', 'bg-teal-600', 'bg-pink-600'];

/** Round initials for a person; the same name always gets the same colour. */
const Avatar = ({ name, size = 'h-6 w-6 text-[11px]' }) => {
  if (!name) {
    return <span title="Unassigned" className={`${size} shrink-0 rounded-full border border-dashed border-slate-300`} />;
  }
  const words = name.trim().split(/\s+/);
  const initials = (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
  const color = COLORS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length];
  return (
    <span title={name} className={`${size} ${color} shrink-0 rounded-full inline-flex items-center justify-center font-bold text-white`}>
      {initials}
    </span>
  );
};

export default Avatar;
