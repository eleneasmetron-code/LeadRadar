import type { Lead, LeadFilters } from '../types';

export function filterLeads(leads: Lead[], filters: LeadFilters): Lead[] {
  const query = filters.query.trim().toLowerCase();

  return leads.filter((lead) => {
    const haystack = [lead.name, lead.website, lead.phone, lead.email, lead.city].join(' ').toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesCity = !filters.city || lead.city === filters.city;
    const matchesNiche = !filters.niche || lead.niche === filters.niche;
    const matchesScore = lead.score >= filters.minScore && lead.score <= filters.maxScore;
    const matchesEmail = !filters.hasEmail || Boolean(lead.email);
    const matchesPhone = !filters.hasPhone || Boolean(lead.phone);
    const matchesSiteDown = !filters.siteDown || lead.siteStatus === 'down' || lead.siteStatus === 'slow';
    const matchesNoWebsite = !filters.noWebsite || !lead.signals.hasWebsite;
    const matchesNoForm = !filters.noForm || !lead.signals.hasForm;
    const matchesOldSite = !filters.oldSite || lead.signals.staleContent;
    const matchesHighPotential = !filters.highPotential || lead.score >= 70;
    const activeCandidateQuality = filters.candidateQuality ?? 'all';
    const leadQuality = lead.candidateQuality ?? 'review';
    const matchesCandidateQuality = activeCandidateQuality === 'all' || leadQuality === activeCandidateQuality;
    const matchesStatus = filters.status === 'all' || lead.leadStatus === filters.status;
    const matchesSource = !filters.source || lead.sourceName === filters.source;

    return (
      matchesQuery &&
      matchesCity &&
      matchesNiche &&
      matchesScore &&
      matchesEmail &&
      matchesPhone &&
      matchesSiteDown &&
      matchesNoWebsite &&
      matchesNoForm &&
      matchesOldSite &&
      matchesHighPotential &&
      matchesCandidateQuality &&
      matchesStatus &&
      matchesSource
    );
  });
}

export function sortLeads(leads: Lead[], sortKey: keyof Pick<Lead, 'score' | 'name' | 'city' | 'checkedAt'>, direction: 'asc' | 'desc') {
  return [...leads].sort((a, b) => {
    const left = a[sortKey];
    const right = b[sortKey];
    const result = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'ru');
    return direction === 'asc' ? result : -result;
  });
}
