// Shared leaf: preserve one error constructor for gateway instanceof checks without adapter import cycles.
export class NativeManagementError extends Error {
  constructor(message: string, public readonly code: 'validation' | 'conflict' | 'storage' = 'validation') { super(message); }
}
