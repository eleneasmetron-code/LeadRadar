import { leadStatusLabels, siteStatusLabels, taskStatusLabels } from '../constants';
import type { LeadStatus, SiteStatus, TaskStatus } from '../types';

type StatusPillProps =
  | { type: 'lead'; value: LeadStatus }
  | { type: 'site'; value: SiteStatus }
  | { type: 'task'; value: TaskStatus };

export function StatusPill(props: StatusPillProps) {
  const label =
    props.type === 'lead'
      ? leadStatusLabels[props.value]
      : props.type === 'site'
        ? siteStatusLabels[props.value]
        : taskStatusLabels[props.value];

  return <span className={`status-pill ${props.type}-${props.value}`}>{label}</span>;
}
