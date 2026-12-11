import type { InventoryDetail } from "./session-queries";
import type { CountSaved } from "./count-contract";
export type WorkspaceState = { data: InventoryDetail; fullRevision: number; readSequence: number; uncertainPlaces: string[] };
export function initialWorkspace(data: InventoryDetail): WorkspaceState { return { data, fullRevision: data.revision, readSequence: 0, uncertainPlaces: [] }; }
export function applyFullRead(state: WorkspaceState, data: InventoryDetail, sequence: number): WorkspaceState {
  if (data.id !== state.data.id || data.revision < state.data.revision || sequence < state.readSequence) return state;
  // Stock can change without incrementing the inventory revision; sequence fences equally-revisioned reads too.
  return { data, fullRevision: data.revision, readSequence: sequence, uncertainPlaces: [] };
}
export function applyCountSaved(state: WorkspaceState, result: CountSaved, readSequence: number): WorkspaceState {
  if (result.inventoryId !== state.data.id) return state;
  const aggregateFresh = result.inventoryRevision >= state.data.revision;
  const stamps = new Map(result.scopes.map(([id,revision,counted])=>[id,{revision,counted}]));
  const uncertain = new Set(state.uncertainPlaces);
  const places = state.data.places.map(place => {
    if (place.id === result.place.id && (result.place.revision > place.revision || (result.place.revision === place.revision && (uncertain.has(place.id) || (result.inventoryRevision >= state.fullRevision && readSequence >= state.readSequence))))) { uncertain.delete(place.id); return result.place; }
    const stamp = aggregateFresh ? stamps.get(place.id) : undefined;
    if (!stamp || stamp.revision <= place.revision) return place;
    uncertain.add(place.id);
    // Update scope metadata, explicitly retaining uncertainty about this place's cached rows.
    return { ...place, revision: stamp.revision, status: stamp.counted ? "counted" as const : "pending" as const, completedAt: null, completedByName: null };
  });
  const updated = places.find(place=>place.id === result.place.id)!;
  const discrepancies = updated === state.data.places.find(place=>place.id === result.place.id) ? state.data.discrepancies : [
    ...state.data.discrepancies.filter(row=>row.locationId !== updated.id),
    ...updated.rows.filter(row=>row.difference !== null && row.difference !== 0 && !(state.data.establishesBaseline && row.expectedQuantity === 0)).map(row=>({ ...row,locationId:updated.id,locationCode:updated.code })),
  ];
  return { ...state, readSequence: Math.max(state.readSequence,readSequence), uncertainPlaces: [...uncertain], data: { ...state.data, places, discrepancies,
    revision: Math.max(state.data.revision,result.inventoryRevision), counted: aggregateFresh ? result.progress.counted : state.data.counted } };
}
