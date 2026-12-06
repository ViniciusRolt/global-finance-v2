# Testando no iPhone — o que fazer quando o QR code não conecta

Este era o bloqueio do projeto em setembro de 2026: o app abria no navegador,
mas o QR code do Expo não conectava no iPhone. Quase sempre é rede, não código.
Siga nesta ordem.

## 1. O básico que resolve 90% dos casos

1. iPhone e computador **na mesma rede Wi-Fi** (não use rede de convidados, nem
   o iPhone no 4G/5G enquanto o PC está no Wi-Fi).
2. No `.env` do frontend, `EXPO_PUBLIC_API_URL` precisa ser o **IP do PC**,
   não `localhost`:
   ```bash
   # descubra o IP: no macOS, segure Option e clique no Wi-Fi;
   # no Windows: ipconfig; no Linux: ip addr
   EXPO_PUBLIC_API_URL=http://192.168.0.10:3000
   ```
   `localhost` no celular aponta para o próprio celular — por isso o login
   falha mesmo com o backend rodando.
3. Rode com LAN explícita:
   ```bash
   npm run dev:lan
   ```

## 2. Se ainda não conectar: túnel

O modo túnel passa por um servidor da Expo e dispensa estar na mesma rede:

```bash
npm run dev:tunnel
```

É mais lento, mas é o melhor teste para saber se o problema é a sua rede
local. Se o túnel funciona e a LAN não, o problema é roteador/firewall.

## 3. Firewall e rede

- **macOS:** Ajustes > Rede > Firewall — libere o Node/Expo, ou desative o
  firewall só para o teste.
- **Windows:** permita o Node.js no Firewall do Windows (redes privadas).
- **Linux:** `sudo ufw allow 8081/tcp && sudo ufw allow 3000/tcp`.
- Redes de faculdade/empresa e VPNs costumam bloquear a porta 8081 (Metro)
  e a 3000 (API). Teste sem VPN e, se possível, no Wi-Fi de casa.

## 4. Expo Go vs. build de desenvolvimento

O Expo Go é ótimo para testar rápido, mas tem limites. Se nada acima
resolver, crie um build de desenvolvimento (ele instala um app próprio,
sem depender do Expo Go):

```bash
npx expo prebuild
npx expo run:ios
```

Isso exige Xcode e um iPhone conectado por cabo (ou conta Apple Developer
para instalar no aparelho). É o caminho definitivo quando o QR code insiste
em não funcionar.

## 5. Checklist rápido quando der erro

| Sintoma | Causa provável |
|---|---|
| QR code abre o Expo Go e fica carregando | PC e iPhone em redes diferentes, ou firewall bloqueando a porta 8081 |
| App abre, mas login dá "não foi possível conectar" | `EXPO_PUBLIC_API_URL` está como `localhost` — troque pelo IP do PC |
| Erro de rede só no celular, no navegador funciona | O backend escuta só em `localhost`? Confira se ele subiu com `app.listen(3000)` e se a porta 3000 está liberada |
| "Network request failed" no túnel | Túnel instável — tente de novo ou volte para a LAN |

## O que eu NÃO testei

Não testei este app num iPhone físico — não tenho um aqui. Tudo acima é o
procedimento padrão do Expo para esse sintoma, na ordem que costuma resolver.
Se você testar e descobrir que era outra coisa, por favor atualize este
arquivo: o próximo desenvolvedor agradece.
