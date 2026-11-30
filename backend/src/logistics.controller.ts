import { Body, Controller, Get, Inject, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { Operations, type Input } from '../../core/operations.ts';

@Controller('api')
export class LogisticsController {
  constructor(@Inject(Operations) private readonly operations: Operations) {}
  @Get('health') health() {
    return { app: 'ostoich', status: 'ok', database: 'postgresql' };
  }
  @Get('dashboard') dashboard() {
    return this.operations.dashboard();
  }
  @Post('clients') createClient(@Body() input: Input) {
    return this.operations.client(input);
  }
  @Put('clients/:id') updateClient(@Param('id') id: string, @Body() input: Input) {
    return this.operations.client(input, id);
  }
  @Put('tariffs/:code') tariff(@Param('code') code: string, @Body() input: Input) {
    return this.operations.updateTariff(code, input);
  }
  @Post('estimates') estimate(@Body() input: Input) {
    return this.operations.estimate(input);
  }
  @Post('quotes') save(@Body() input: Input) {
    return this.operations.createQuote(input);
  }
  @Patch('quotes/:number/status') status(
    @Param('number', ParseIntPipe) number: number,
    @Body() input: Input,
  ) {
    return this.operations.changeStatus(number, input);
  }
  @Post('movements') movement(@Body() input: Input) {
    return this.operations.movement(input);
  }
}
