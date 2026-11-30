import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { DomainError } from '../../core/errors.ts';

@Catch()
export class ApiErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    if (error instanceof DomainError) {
      response.status(error.status).json({ message: error.message });
      return;
    }
    if (error instanceof HttpException && error.getStatus() < 500) {
      response.status(error.getStatus()).json({ message: error.message });
      return;
    }
    console.error(error);
    response.status(500).json({ message: 'Ocurrió un error al procesar la operación.' });
  }
}
