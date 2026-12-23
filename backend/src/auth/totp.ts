// TOTP (RFC 6238) — o código de 6 dígitos do Google Authenticator e
// de outros aplicativos autenticadores. Implementado com o crypto do
// Node (HMAC-SHA1 + base32), sem dependência nova: é o algoritmo
// padrão, com janela de tolerância de 1 passo (30s para cada lado)
// para relógios levemente dessincronizados.
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Codificar(bytes: Buffer): string {
  let bits = 0;
  let valor = 0;
  let saida = '';
  for (const byte of bytes) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      saida += ALFABETO_BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) saida += ALFABETO_BASE32[(valor << (5 - bits)) & 31];
  return saida;
}

export function base32Decodificar(texto: string): Buffer {
  const limpo = texto.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const caractere of limpo) {
    valor = (valor << 5) | ALFABETO_BASE32.indexOf(caractere);
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// Segredo novo: 20 bytes aleatórios em base32 (160 bits, o tamanho
// recomendado para TOTP). É o que vai no QR code / chave manual.
export function gerarSegredoTotp(): string {
  return base32Codificar(randomBytes(20));
}

function codigoDoContador(segredoBase32: string, contador: number): string {
  const contadorBytes = Buffer.alloc(8);
  contadorBytes.writeBigUInt64BE(BigInt(contador));
  const hash = createHmac('sha1', base32Decodificar(segredoBase32))
    .update(contadorBytes)
    .digest();
  const deslocamento = hash[hash.length - 1] & 0x0f;
  const binario =
    ((hash[deslocamento] & 0x7f) << 24) |
    ((hash[deslocamento + 1] & 0xff) << 16) |
    ((hash[deslocamento + 2] & 0xff) << 8) |
    (hash[deslocamento + 3] & 0xff);
  return String(binario % 1_000_000).padStart(6, '0');
}

export function codigoTotpAtual(segredoBase32: string, agora = Date.now()): string {
  return codigoDoContador(segredoBase32, Math.floor(agora / 30_000));
}

// Aceita o passo atual e um para cada lado (janela padrão de 1).
export function verificarCodigoTotp(
  segredoBase32: string,
  codigo: string,
  agora = Date.now(),
): boolean {
  if (!/^\d{6}$/.test(codigo)) return false;
  const contador = Math.floor(agora / 30_000);
  for (const passo of [contador - 1, contador, contador + 1]) {
    const esperado = Buffer.from(codigoDoContador(segredoBase32, passo));
    const recebido = Buffer.from(codigo);
    if (esperado.length === recebido.length && timingSafeEqual(esperado, recebido)) {
      return true;
    }
  }
  return false;
}

// URL otpauth:// que o aplicativo autenticador lê do QR code.
export function urlOtpauth(segredoBase32: string, email: string): string {
  const emissor = 'Global Finance';
  const rotulo = encodeURIComponent(`${emissor}:${email}`);
  return (
    `otpauth://totp/${rotulo}?secret=${segredoBase32}` +
    `&issuer=${encodeURIComponent(emissor)}&algorithm=SHA1&digits=6&period=30`
  );
}

// Chave manual agrupada de 4 em 4, para digitar sem QR code.
export function chaveManual(segredoBase32: string): string {
  return segredoBase32.replace(/(.{4})/g, '$1 ').trim();
}
