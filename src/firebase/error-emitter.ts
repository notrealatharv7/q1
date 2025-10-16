
// A simple, shared event emitter for client-side communication between components.
// This is used to decouple the error source from the error display.

import { EventEmitter } from 'events';
import type { FirestorePermissionError } from './errors';

type AppEvents = {
  'permission-error': (error: FirestorePermissionError) => void;
};

// We need to cast the EventEmitter to our typed version
class TypedEventEmitter extends EventEmitter {
  emit<E extends keyof AppEvents>(event: E, ...args: Parameters<AppEvents[E]>): boolean {
    return super.emit(event, ...args);
  }

  on<E extends keyof AppEvents>(event: E, listener: AppEvents[E]): this {
    return super.on(event, listener);
  }

  off<E extends keyof AppEvents>(event: E, listener: AppEvents[E]): this {
    return super.off(event, listener);
  }
}

export const errorEmitter = new TypedEventEmitter();
