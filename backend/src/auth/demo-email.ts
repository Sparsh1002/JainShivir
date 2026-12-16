const demoEmail = /^[a-z0-9][a-z0-9._+-]{0,62}@example\.test$/;

export function normalizeDemoEmail(input: string) {
  const email = input.trim().toLowerCase();
  return demoEmail.test(email) ? email : null;
}
