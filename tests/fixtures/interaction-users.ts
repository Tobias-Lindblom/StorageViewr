// Synthetic accounts exist only in the owned, temporary browser-test database.
export const interactionPassword = "e2e-sakert-losenord-2026";
export const interactionEmail = (worker: number) => "interaction-" + (worker % 8) + "@example.test";
