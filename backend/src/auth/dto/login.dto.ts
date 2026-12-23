import { IsEmail, IsOptional, IsString, Matches } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  senha!: string;

  // Código do aplicativo autenticador, só quando a verificação em
  // duas etapas está ativada na conta.
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'O código do autenticador tem 6 dígitos' })
  codigoTotp?: string;
}
