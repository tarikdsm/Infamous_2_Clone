# O som das ruas de Porto Âmbar

O trânsito acompanha os carros que realmente circulam na ilha. Dá para ouvir a aproximação, a redução de marcha antes da faixa e a passagem para o outro lado da rua. Na chuva, o som de água acompanha os pneus. Em cima de um carro, o motor fica no centro do estéreo e o volume recua para deixar espaço para a trilha e os avisos.

## Abrigos e chuva

Debaixo da Ponte das Velas, o vento perde agudos e a chuva na água recua. Passa a ser possível ouvir as gotas contra o tabuleiro acima da cabeça. Perto da borda, a chuva a céu aberto vem do lado da saída. Na Estação das Marés, as batidas do teto chegam mais fracas a quem passa na água sob o saguão do que a quem está na galeria.

O construtor de `Game` chama `audio.shelters(this.world, graphics.atmosphere)`. O [campo acústico](../src/audio/shelter.ts) usa a altura dos ouvidos de Íris, a 1,44 m dos pés. Cinco raios de até 32 m consultam os colisores. O central segue em sentido inverso à chuva e usa o [mesmo vento das gotas](../src/render/rainField.ts). Com tempo seco ele aponta para cima. Os quatro raios laterais medem as aberturas. Eles se afastam mais do centro junto aos toldos baixos. A direção das aberturas é projetada no eixo direito da câmera. Virar a câmera troca os lados do estéreo sem mudar o abrigo sobre Íris.

Quando o raio central encontra um teto durante a tempestade, uma consulta de altura busca uma superfície superior. O som das batidas perde força se outra laje ou um telhado separar o impacto do ouvinte. É uma aproximação por geometria e altura. A forma de cada material, as reflexões acústicas entre paredes e o isolamento de salas fechadas ficam fora do cálculo.

O áudio reutiliza o ruído do jogo e sintetiza uma amostra com 185 impactos curtos, duas ressonâncias e finais sobrepostos na emenda. As duas vozes de teto percorrem a mesma amostra em pontos e ritmos diferentes. A amostra mono ocupa cerca de 275 KiB. As fontes permanecem conectadas durante o jogo. A mudança de ganho, timbre e direção usa transições graduais do Web Audio. Não há criação de fonte por gota de telhado.

O filtro age só no vento e na chuva. Os avisos de combate mantêm o posicionamento original e fazem o ambiente recuar brevemente. O trânsito, a música e a reverberação dos efeitos conservam suas ligações. O cálculo de abrigo é limitado a 25 atualizações por segundo e para com a pausa, aba oculta ou volume geral zero.

### Teste de travessia

`node --import tsx --test tests/audio.shelter.test.ts` verifica a ponte, a estação, o vento e os 468 toldos e marquises da planta. `node tests/audio.shelter.offline.mjs` executa oito cenários de 10 segundos em Chrome, com GPU e saída física de áudio desativadas. O teste usa o grafo de áudio de jogo em `OfflineAudioContext` a 48 e 44,1 kHz. A opção `--clip` envia à saída padrão um WAV estéreo de 10 segundos a 24 kHz com a entrada e a saída da ponte.

Os valores abaixo combinam a energia dos dois canais, com volume geral em 80%. As janelas duram 0,95 s. A referência da estação é o canal central descoberto. O ensaio isola o vento, a chuva e as batidas no teto. Veículos, música, passos e sons incidentais ficam fora dessas medições.

| Local e tempo | Ao ar livre a 48 kHz | Sob a cobertura a 48 kHz | Redução a 48 kHz | Redução a 44,1 kHz |
| --- | ---: | ---: | ---: | ---: |
| Ponte, tempestade | −31,62 dBFS | −38,38 dBFS | 6,76 dB | 6,83 dB |
| Ponte, sol | −37,88 dBFS | −43,49 dBFS | 5,61 dB | 5,61 dB |
| Marquise, tempestade | −33,97 dBFS | −40,06 dBFS | 6,08 dB | 6,15 dB |
| Marquise, sol | −49,56 dBFS | −53,44 dBFS | 3,89 dB | 3,88 dB |
| Estação, saguão em tempestade | −31,62 dBFS | −36,11 dBFS | 4,49 dB | 4,50 dB |

Na entrada da ponte, virar a câmera inverteu a predominância de aproximadamente 5,2 dB da chuva. Com um aviso de ataque a 5 m, o canal da ameaça predominou entre 7,57 e 8,21 dB nas duas orientações e taxas de amostragem. O teste também verificou o desaparecimento dos impactos ao passar para tempo seco e o silêncio do ambiente durante pausa, ocultação da aba e volume zero.

Na execução de referência, a amostra levou de 5,1 a 5,4 ms para ser gerada uma vez. O agendamento de 4.800 atualizações, incluindo os testes de aviso e de pausa, levou de 16,6 a 25,1 ms por taxa de amostragem. Esses tempos medem o agendamento em memória. A latência do dispositivo e o custo da partida completa dependem da máquina.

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

Os cinco testes unitários de trânsito conferem estéreo e velocidade relativa, marcha lenta e borrifo, aceleração e queda rápida, seleção estável e viagem rápida. A prova de carona usa a planta e a simulação do jogo, incluindo uma curva e uma parada do furgão do Mercado.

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
