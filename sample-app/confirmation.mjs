export function sendConfirmation(delayMs, onConfirm) {
  setTimeout(() => onConfirm("Order confirmed"), delayMs);
}
