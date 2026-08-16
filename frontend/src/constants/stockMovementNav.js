/** Passed in router location.state when opening Stock Movement from the menu to reset page UI. */
export const STOCK_MOVEMENT_RESET_STATE = { resetStockMovementView: true };

const STOCK_PATHS = new Set([
  "/stock-movement/dealer",
  "/stock-movement/department",
  "/stock-movement/group",
  "/stock-movement-update",
]);

export function isStockMovementPath(path) {
  return STOCK_PATHS.has(path);
}
