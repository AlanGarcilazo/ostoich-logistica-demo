import { DomainError } from '../core/errors.ts';

const endpoints = [
  ['GET', /^dashboard$/, (ops) => ops.dashboard()],
  ['POST', /^clients$/, (ops, input) => ops.client(input)],
  ['PUT', /^clients\/([\w-]+)$/, (ops, input, id) => ops.client(input, id)],
  ['PUT', /^tariffs\/([\w-]+)$/, (ops, input, code) => ops.updateTariff(code, input)],
  ['POST', /^estimates$/, (ops, input) => ops.estimate(input)],
  ['POST', /^quotes$/, (ops, input) => ops.createQuote(input)],
  ['PATCH', /^quotes\/(\d+)\/status$/, (ops, input, number) => ops.changeStatus(Number(number), input)],
  ['POST', /^movements$/, (ops, input) => ops.movement(input)],
];

export function matchOperation(method, path) {
  for (const [verb, pattern, run] of endpoints) {
    const match = pattern.exec(path);
    if (method === verb && match) return (ops, input) => run(ops, input, match[1]);
  }
  throw new DomainError(404, 'La operación no existe.');
}

export function parseForm(text) {
  if (Buffer.byteLength(text) > 16384) throw new DomainError(413, 'El formulario es demasiado grande.');
  try {
    const input = JSON.parse(text);
    if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  } catch {
    // An incomplete request and an invalid JSON object get the same validation feedback.
  }
  throw new DomainError(400, 'El formulario no tiene un formato válido.');
}
