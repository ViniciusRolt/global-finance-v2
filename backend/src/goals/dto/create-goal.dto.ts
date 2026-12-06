import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateGoalDto {
  @IsString()
  nome!: string;

  /** Valor alvo em centavos (ex.: R$ 5.000,00 = 500000). */
  @IsInt()
  @Min(1)
  alvoCentavos!: number;

  @IsOptional()
  @IsString()
  prazo?: string; // ISO 8601, ex.: "2027-06-30"
}
