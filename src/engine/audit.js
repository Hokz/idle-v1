// Audit log (M20.2): every command of a capability for types 1, 2 or 3 (GM, CM,
// Dev) leaves one line: who, what, when, value before and after. Kept in the
// save, newest last, up to AUDIT_LINES. The time comes from the host (the
// engine has no clock).
export const AUDIT_LINES = 500;

export function audit(s, { t, account, command, capability, args, before, after, ok = true, error = null }) {
  s.audit ??= [];
  s.audit.push({
    t, accountId: account?.id ?? null, accountType: account?.accountType ?? 0, command, capability,
    args: args ?? null, before: before ?? null, after: after ?? null, ok, ...(error ? { error } : {}),
  });
  if (s.audit.length > AUDIT_LINES) s.audit.splice(0, s.audit.length - AUDIT_LINES);
}
