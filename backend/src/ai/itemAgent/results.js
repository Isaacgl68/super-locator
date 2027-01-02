const MAX_PLACES = 4
export const MAX_SHOWN = 5 // findings in one reply

/** A search result for the model: short, and without what doesn't apply. */
export function describe(plan, { type, id, name, above, via, places }) {
  const shown = places.slice(0, MAX_PLACES).map((p) => ({
    name: p.name, ...(p.kind && { kind: p.kind }), ...(plan.floors.length > 1 && { floor: p.floor.name }),
  }))
  return {
    type,
    id,
    name,
    ...(above.length && { in: above.map((c) => c.name).join(' > ') }),
    ...(via && { notMarkedLookAt: via.name }),
    places: shown,
    ...(places.length > shown.length && { morePlaces: places.length - shown.length }),
  }
}

/** A shelf (see shelf() in db/storePlan.js) for the model, with the types and ids to answer with. */
export function describeShelf(plan, { place, holds, items }) {
  const brief = ({ type, id, name }) => ({ type, id, name })
  return {
    name: place.name,
    ...(place.kind && { kind: place.kind }),
    ...(plan.floors.length > 1 && { floor: place.floor.name }),
    has: holds.map(brief),
    ...(items.length && { itemsOnTheUnit: items.map(brief) }),
  }
}

/** Something found, for the UI to highlight and to say where it is (from the data: the model's message isn't checked). */
export const toFinding = ({ type, id, name, above, via, planItemId, places }) => ({
  type, id, name, above, via, ...(planItemId && { planItemId }), places: places.map(({ name, floor }) => ({ name, floor })),
})
