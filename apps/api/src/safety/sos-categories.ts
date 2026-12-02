/** Which trade an SOS goes to when staff have not set a rule (doc 25 D-F6). */
/**
 * Emergencies where getting someone there matters more than their paperwork (owner decision,
 * 2026-12-02). Electrical hazards still require the documents. The verified badge and open-report
 * rules of high-risk work, and an approved active account, always apply.
 */
export const SOS_WITHOUT_DOCUMENTS: readonly string[] = ['WATER', 'GAS'];

export const BUILT_IN_SOS: Record<string, string> = { WATER: 'PLUMBING', ELECTRIC: 'ELECTRICAL', GAS: 'PLUMBING' };
