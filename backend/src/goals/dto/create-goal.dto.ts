import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateGoalDto {
  @IsString()
  nome!: string;

  /** Valor alvo em centavos (ex.: R$ 5.000,00 = 500000). */
  @IsInt()
  @Min(1)
  alvoCentavos!: number;

  /** Moeda da meta (ISO 4217). Padrão: BRL. Se houver conta vinculada,
   *  precisa ser a mesma moeda da conta. */
  @IsOptional()
  @IsString()
  @Length(3, 3)
  moeda?: string;

  /** Conta/caixinha vinculada via Open Finance (opcional). Com vínculo,
   *  a progressão da meta acompanha o saldo dessa conta. */
  @IsOptional()
  @IsString()
  contaId?: string;

  @IsOptional()
  @IsString()
  prazo?: string; // ISO 8601, ex.: "2027-06-30"
}
