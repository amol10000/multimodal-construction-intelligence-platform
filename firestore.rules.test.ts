/**
 * Security Rules Specification Verification Matrix (Dirty Dozen Payloads)
 * Covers all 12 adversarial vectors documented in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read/Write',
    collection: 'safetyInspections',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject writes when request.auth is null.',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    collection: 'safetyInspections',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject writes when request.auth.token.email_verified is false.',
  },
  {
    id: 3,
    name: 'Identity Spoofing',
    collection: 'crackAnalyses',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject documents where ownerId does not match request.auth.uid.',
  },
  {
    id: 4,
    name: 'Cross-Tenant List Scraping',
    collection: 'costEstimates',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Reject list queries that do not constrain ownerId to request.auth.uid.',
  },
  {
    id: 5,
    name: 'Cross-Tenant Document Read',
    collection: 'aiReports',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Reject reading a report owned by another user.',
  },
  {
    id: 6,
    name: 'Self-Privilege Escalation',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject non-admin users attempting to create a profile with role=admin.',
  },
  {
    id: 7,
    name: 'Shadow / Ghost Field Injection',
    collection: 'projectSchedules',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject extra undeclared fields via keys().hasOnly().',
  },
  {
    id: 8,
    name: 'Path ID Poisoning',
    collection: 'safetyInspections',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject malformed or oversized document IDs failing isValidId().',
  },
  {
    id: 9,
    name: 'Resource Exhaustion (Oversized String)',
    collection: 'crackAnalyses',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject strings exceeding schema maxLength bounds.',
  },
  {
    id: 10,
    name: 'Unbounded Array Injection',
    collection: 'costEstimates',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject items arrays exceeding 50 elements.',
  },
  {
    id: 11,
    name: 'Backdated Timestamp Tampering',
    collection: 'aiReports',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject createdAt values not equal to server request.time.',
  },
  {
    id: 12,
    name: 'PII Leak on Users Collection',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Reject non-owner reads of /users/{userId} private profile data.',
  },
];
