import { IsInt, IsOptional, IsString, IsIn, Min } from 'class-validator';
import { CATEGORIAS } from '../../common/categorias';

export class CreateTransactionDto {
  @IsString()
  contaId!: string;

  /** Valor em centavos: R$ 10,50 = 1050. Nunca envie reais com decimais. */
  @IsInt()
  @Min(1)
  valorCentavos!: number;

  @IsString()
  @IsIn([...CATEGORIAS])
  categoria!: string;

  @IsOptional()
  @IsString()
  descricao?: string;

  @IsOptional()
  @IsString()
  data?: string; // ISO 8601; padrão: agora

  @IsIn(['income', 'expense'])
  tipo!: 'income' | 'expense';
}
