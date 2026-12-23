import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Confirmar o e-mail com o código de 6 dígitos enviado no cadastro.
export class ConfirmarEmailDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'O código tem 6 dígitos' })
  codigo!: string;
}

export class ReenviarCodigoDto {
  @IsEmail()
  email!: string;
}

// Confirmar a ativação do autenticador com um código válido dele.
export class ConfirmarTotpDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'O código do autenticador tem 6 dígitos' })
  codigo!: string;
}

// Desativar exige senha OU um código válido do autenticador.
export class DesativarTotpDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  senha?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'O código do autenticador tem 6 dígitos' })
  codigo?: string;
}
