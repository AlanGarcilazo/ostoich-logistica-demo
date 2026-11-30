export class DomainError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function invalid(message: string): never {
  throw new DomainError(400, message);
}
export function missing(message: string): never {
  throw new DomainError(404, message);
}
export function conflict(message: string): never {
  throw new DomainError(409, message);
}
