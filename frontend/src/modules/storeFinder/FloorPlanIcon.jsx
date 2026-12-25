import React from 'react';

/**
 * A floor plan seen from above: outer walls, rooms with gaps for the doors, and an open entrance door. (Fluent's map
 * icon looks like street directions.) `1em` in size, as Fluent's icons are.
 */
const FloorPlanIcon = (props) => (
  <svg
    {...props}
    width="1em" height="1em" viewBox="0 0 20 20" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
  >
    <path d="M10 17.5H2.5v-15h15v15H15" />
    <path d="M8.5 2.5v4M8.5 9.5v2M2.5 11.5h6M12.5 8.5h5" />
    <path d="M15 17.5v-5a5 5 0 0 0-5 5" strokeWidth="1" />
  </svg>
);

export default FloorPlanIcon;
