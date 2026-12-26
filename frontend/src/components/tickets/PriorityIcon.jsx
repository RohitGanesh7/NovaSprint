import React from 'react';
import { ChevronDown, ChevronUp, ChevronsUp, Equal } from 'lucide-react';

const PRIORITIES = {
  critical: [ChevronsUp, 'text-red-600'],
  high: [ChevronUp, 'text-red-500'],
  medium: [Equal, 'text-amber-500'],
  low: [ChevronDown, 'text-blue-500'],
};

/** The small arrow that shows how urgent a ticket is. */
const PriorityIcon = ({ priority }) => {
  const [Icon, color] = PRIORITIES[priority] || PRIORITIES.medium;
  return (
    <span title={`${priority || 'medium'} priority`} className="inline-flex">
      <Icon className={`h-4 w-4 ${color}`} aria-label={`${priority || 'medium'} priority`} />
    </span>
  );
};

export default PriorityIcon;
