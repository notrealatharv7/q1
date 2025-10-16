
export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete' | 'write';
  requestResourceData?: any;
};

/**
 * A custom error class for Firestore permission-denied errors that includes
 * rich context about the failed request, which can be used for debugging
 * security rules.
 */
export class FirestorePermissionError extends Error {
  public readonly context: SecurityRuleContext;

  constructor(context: SecurityRuleContext) {
    const message = `FirestorePermissionError: Insufficient permissions for ${context.operation} on ${context.path}`;
    super(message);
    this.name = 'FirestorePermissionError';
    this.context = context;

    // This is for environments that support it (like V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, FirestorePermissionError);
    }
  }

  /**
   * Returns a short, readable string representation of the error.
   */
  toShortString(): string {
    return `Operation: ${this.context.operation}\nPath: ${this.context.path}`;
  }

  /**
   * Returns a detailed JSON string representation of the error context,
   * which can be used for debugging security rules.
   */
  toString(): string {
    const output = {
        'rules-request': {
            // This structure mimics the request object available in security rules
            method: this.context.operation,
            path: `/databases/(default)/documents/${this.context.path}`,
            // In a real implementation, you would populate auth from the current user state
            auth: "Developer context: auth object not available in Server Actions. Check rules for request.auth.",
        },
        'rules-resource': {
            data: this.context.requestResourceData,
        },
        'error-summary': 'Permission was denied. Review the request details above and compare with your firestore.rules to diagnose the issue.'
    };
    return JSON.stringify(output, null, 2);
  }
}
