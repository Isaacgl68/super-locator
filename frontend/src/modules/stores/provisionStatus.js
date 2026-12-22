// A store's provision status (the API's `provisionStatus`), in workflow order.
export const PROVISION_STATUSES = [
  { value: 'not-ready', label: 'Not ready' },
  { value: 'not-published', label: 'Not published' },
  { value: 'published', label: 'Published' },
];
export const DEFAULT_PROVISION_STATUS = 'not-ready'; // a new store's, as in the backend

export const provisionStatusLabel = (value) =>
  (PROVISION_STATUSES.find((s) => s.value === value) ?? PROVISION_STATUSES[0]).label;
