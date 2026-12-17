# O som das ruas de Porto Âmbar

O trânsito acompanha os carros que realmente circulam na ilha. Dá para ouvir a aproximação, a redução de marcha antes da faixa e a passagem para o outro lado da rua. Na chuva, o som de água acompanha os pneus. Em cima de um carro, o motor fica no centro do estéreo e o volume recua para deixar espaço para a trilha e os avisos.

## Integração

Em cada quadro ativo, `audio.update(dt, track, player, camera.right)` registra a posição e a velocidade de Íris e a direção da câmera. Logo depois, `audio.traffic(traffic, atmosphere.storm)` lê a frota via `traffic.cars`. A simulação conserva a ordem e a identidade dos veículos. O áudio nunca altera esses dados.

O campo sonoro em [traffic.ts](../src/audio/traffic.ts) usa três vozes fixas. A seleção considera a distância e dá peso extra à altura. O alcance horizontal máximo é de cerca de 33 m. Para entrar no lugar de uma voz ativa, um carro precisa estar aproximadamente 13% mais perto. Isso evita que duas fontes a distâncias semelhantes troquem de posição no estéreo a cada quadro. A atualização dos parâmetros ocorre no máximo 25 vezes por segundo, com interpolação no próprio Web Audio.

O efeito Doppler usa a velocidade relativa ao longo da linha entre a personagem e o veículo. A parcela radial é limitada a 20 m/s em cada sentido para conter mudanças bruscas durante impulsos e quedas. Na carona, a velocidade da superfície de apoio se soma à de Íris. Enquanto existe esse contato, o carro mais próximo é tratado como o suporte. Ele fica centralizado e sem Doppler. A posição dos outros continua relativa ao movimento da dupla.

### Síntese e volume

- A amostra de motor é original e gerada em memória. São 252 ignições, com variações de pressão e instante, dezesseis impulsos de escape e quatro intensidades de cilindro. As últimas ressonâncias continuam no início da amostra. A rotação varia com o modelo, a aceleração, a frenagem e uma troca de marcha. Um filtro passa-altas de 70 Hz reduz a energia dos graves.
- Cada voz reaproveita o ruído branco do jogo. Dois filtros separam a rodagem e o borrifo da água. A distância percorrida, a velocidade e a curva modulam a textura. A água acompanha a transição da tempestade. Ao parar, os pneus silenciam e o motor fica em marcha lenta.
- O motor ocupa 108.864 amostras mono a 24 kHz, cerca de 425 KiB em ponto flutuante. A abertura prepara esses dados em `prime()`. Se essa etapa for pulada, o primeiro gesto prepara a amostra. As seis fontes de áudio, duas por voz, só são criadas no primeiro quadro ativo com áudio habilitado. A troca de carros reutiliza as fontes existentes.
- O controle geral de volume e o limitador de [index.ts](../src/audio/index.ts) atuam sobre o trânsito. O volume de música continua independente. Um ganho exclusivo do trânsito fica depois dos filtros e antes do barramento de efeitos. O trânsito não envia sinal à reverberação. Na pausa, ao ocultar a aba ou ao zerar o volume, o ganho fecha diretamente e a retomada é gradual.

## Verificação

Os testes unitários estão incluídos em `npm test`. Para repetir só a parte de áudio, execute na raiz do projeto com as dependências instaladas e o Chrome disponível.

```sh
npx tsx --test tests/audio.traffic.test.ts
node tests/audio.offline.mjs
```

Os cinco testes unitários conferem estéreo e velocidade relativa, marcha lenta e borrifo, aceleração e queda rápida, seleção estável e viagem rápida. A prova de carona usa a planta e a simulação do jogo, incluindo uma curva e uma parada do furgão do Mercado.

O segundo comando usa um servidor local e Chrome sem janela, com GPU e saída de som desativadas. `OfflineAudioContext` gera trechos estéreo de 12 s em memória a 44,1 e 48 kHz. O ensaio usa o mesmo barramento e o mesmo limitador do jogo, o volume geral padrão de 80% e ruído de teste com semente fixa. Cada passagem cruza a frente da personagem a 8 m/s e alcança a menor distância em 5,5 s. O caso de um veículo usa um afastamento lateral de 2,6 m. A prova de carga considera três carros na chuva e outros 61 fora do alcance. São trajetórias sintéticas repetíveis para comparar os níveis.

### Níveis medidos em 17 de dezembro de 2026

O RMS combina a energia dos dois canais. O pico considera a amostra mais alta de qualquer canal. A tabela mostra o segundo central da passagem, de 5 a 6 s, com o trânsito isolado.

| Condição | RMS a 48 kHz | Pico a 48 kHz | RMS a 44,1 kHz |
| --- | ---: | ---: | ---: |
| Carro em movimento | −38,96 dBFS | −23,14 dBFS | −38,80 dBFS |
| Mesmo carro sob chuva | −36,78 dBFS | −19,96 dBFS | −36,60 dBFS |
| Carona em pista seca | −43,35 dBFS | −30,36 dBFS | −43,20 dBFS |
| Marcha lenta | −47,47 dBFS | −34,42 dBFS | −47,47 dBFS |
| Três veículos sob chuva | −32,24 dBFS | −18,15 dBFS | −32,00 dBFS |

A 48 kHz, o canal esquerdo predominou em 15,47 dB na aproximação e o direito em 14,41 dB no afastamento. Na carona, a diferença foi zero. Reduzir o volume geral de 80% para 40% diminuiu o RMS da passagem em 6,02 dB.

Na verificação de pausa, aba oculta e volume zero, os controles reais de `AudioEngine` receberam um relógio simulado. A renderização continuou mesmo durante a ocultação. Após uma margem de 20 ms para a latência do limitador, todas as amostras dos dois canais foram exatamente zero em cada intervalo. O sinal voltou nas três retomadas, em ambas as taxas.

O cálculo de energia entre 0 e 60 Hz usou intervalos de 2 Hz em uma janela de meio segundo. A maior fração medida foi 3,3%, em marcha lenta. A correlação da carona com cópias deslocadas pelos períodos nominais do ruído e do motor, 2 e 4,536 s, ficou abaixo de 0,04 em módulo.

### Mistura com a música

O teste decodifica os trechos de 26 a 38 s das três faixas locais a 48 kHz. A música usa o nível de jogo de −5 dB e o ajuste padrão de 48%. O segundo passe soma a prova de três veículos na chuva.

| Faixa | RMS da música | RMS com trânsito | Pico com trânsito | Variação do RMS na passagem de 1 s |
| --- | ---: | ---: | ---: | ---: |
| Baía | −24,06 dBFS | −23,96 dBFS | −9,47 dBFS | +0,55 dB |
| Carga | −24,42 dBFS | −24,31 dBFS | −9,45 dBFS | +0,50 dB |
| Pulso | −24,56 dBFS | −24,44 dBFS | −9,62 dBFS | +0,76 dB |

### Custo e limites

Na execução de referência, gerar a amostra levou de 1,1 a 9,5 ms e montar o conjunto das três vozes levou de 0,5 a 1,2 ms. Agendar os 720 passos de cada trecho de 12 s consumiu de 0,6 a 5,5 ms no total. A renderização offline levou de 118 a 205 ms por trecho. Os tempos variam com o equipamento e a carga da máquina.

As medições isolam o trânsito e as três faixas de música. Ficam de fora o vento, a chuva geral, os efeitos de combate e a interface. A distância e a altura dão uma aproximação acústica simples, sem traçado de raios pelas fachadas. Os ensaios medem níveis digitais e estabilidade de controle. A percepção em alto-falantes e fones, a latência do dispositivo e o custo durante uma partida completa exigem uma avaliação separada.
