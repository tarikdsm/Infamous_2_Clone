# Luz, materiais e contato

## Reflexos em cada clima

O céu e a iluminação indireta compartilham o mesmo horizonte. Ao iniciar o jogo com suporte a alvos de ponto flutuante, o renderizador captura três mapas cúbicos de 256 pixels por face com o céu de cada clima. O filtro por rugosidade é calculado uma vez na preparação. Uma face inferior mais escura simula a contribuição das ruas, em vez de lançar a cor do horizonte sobre a parte de baixo dos objetos.

Durante a transição, enquanto nenhum céu predomina, a luz difusa assume parte da iluminação. A mudança de mapa ocorre quando a contribuição especular do céu anterior chega perto de zero. Só um mapa está ativo por vez. O modo foto usa o mesmo ambiente da partida.

Em `npm run test:visual`, seis mudanças de clima a 120 Hz verificam o reuso dos três mapas e o peso na troca. Em seguida o navegador captura o resultado de cada clima e um relâmpago sob tempestade.

## Escalada

Em `src/render/effects.ts`, o lote de sombras dos pés também recebe até quatro marcas na face em que Íris está subindo. Cada mão e cada bota usa um raio de até 72 cm na direção oposta à normal de apoio. O raio começa 20 cm à frente do ponto de contato para acomodar uma mão que atravessa um pouco a parede durante a animação.

A opacidade diminui com o afastamento da superfície e com o ângulo de visão. A medida do pé desconta 14 cm entre o tornozelo e a ponta da bota. A marca fica 12 cm à frente da face de colisão para cobrir também o friso de 11,5 cm do Farol. É uma aproximação. Uma saliência mais profunda pode encobrir a marca. O raio precisa encontrar uma face alinhada com o apoio. Assim a mão que passou da borda deixa de produzir sombra no vazio.

O custo adicional durante a escalada é de até quatro consultas à colisão e oito triângulos. A orientação e a opacidade usam a matriz de cada instância. O jogo dispensa consultas extras em postes, cabos, saltos e quando a personagem está oculta.

## Fim de tarde depois da chuva

Em `src/city/materials.ts`, o escurecimento por umidade alcança uma área maior do que o reflexo intenso. Os pontos de maior acúmulo de água continuam lisos. Entre eles aparecem o grão do concreto e as juntas do piso. O grão acompanha a orientação da rua quando a câmera gira e perde força gradualmente entre 6 e 24 metros. A tempestade e a noite conservam a distribuição de água usada pelos reflexos. O ajuste reutiliza as texturas do material da cidade.

## Verificação visual

Foram comparados oito pares no Chrome com a GeForce RTX 3070 em Ultra a 1600 × 900. Cada execução partiu de uma sessão limpa com a mesma sequência pseudoaleatória. A simulação avançou em passos de 1/30 s com o HUD oculto. O tempo, a posição da personagem e a transformação da câmera coincidiram em cada par. Os PNGs locais e os registros de câmera ficaram em `output/perfil/contato/` com prefixos `before-` e `after-`.

| Cena | O que conferir | Resultado |
| --- | --- | --- |
| `farol`, `farol2`, `obliquo`, `beirada` | Contato das luvas e botas no reboco, na faixa vermelha e na janela | Quatro instâncias extras. Em `farol`, 115 chamadas de desenho nas duas versões |
| `telhado` | Poça junto à faixa amarela da Gráfica Estrela | O percentil 99 de brilho no destaque passou de 224 para 186 na escala de 0 a 255 |
| `rua` | Largo do Mercado ao pôr do sol | Juntas e a pintura da praça seguem visíveis entre as manchas de umidade |
| `storm`, `night` | Reflexos das vitrines e dos veículos no Largo | Em 1.440.000 pixels, 24 na tempestade e zero à noite variaram mais de 5 níveis em algum canal RGB |

O recorte do telhado usa x de 90 a 249 e y de 770 a 899, com origem no canto superior esquerdo. O brilho usa a soma dos canais do PNG com pesos 0,2126, 0,7152 e 0,0722 para vermelho, verde e azul. As capturas avaliam a aparência e a contagem de chamadas. O avanço controlado da simulação não mede a taxa de quadros em tempo real.

Para verificar as quatro orientações da parede, a distância, os limites do sólido e a compatibilidade com as sombras no chão, execute `node --import tsx --test tests/contatos.test.ts`.

## Reflexos da baía no Ultra

O reflexo segue a altura da malha de água, hoje 2,6 m abaixo da rua. A câmera virtual reflete a posição e a orientação da câmera de jogo ou de foto. O recorte oblíquo usa o nível da água como plano próximo para excluir a geometria submersa. A captura tem uma pequena margem fora do enquadramento para as ondas poderem desviar os raios nas bordas.

A camada 27 reúne o céu, as luzes, o cais, os navios, os terminais, as árvores, as quadras da orla, os edifícios altos e a encosta oposta. Íris, os veículos em movimento, os pedestres, a espuma e as partículas ficam fora da captura. Prédios baixos do interior e detalhes de rua também são omitidos, portanto alguns elementos vistos entre prédios podem faltar no reflexo.

O renderizador gera uma nova imagem a cada desenho ativo da baía. A textura HDR linear usa 60% de cada dimensão da imagem principal, com limite de 1280 pixels no lado maior. A água combina níveis de detalhe dessa textura segundo a rugosidade, a chuva e o ângulo de visão. A distorção diminui junto à linha do casco e ao cais. A exposição, o brilho e o mapeamento de tons continuam a cargo de `Film`. O espelho reutiliza o mapa de sombras existente, que pode estar um quadro atrás da ação.

A captura começa gradualmente nos 40 m finais antes do cais. O centro da cidade, as câmeras voltadas para o céu, os níveis abaixo de Ultra e a saída direta sem HDR dispensam essa passagem. A partir de 96 m entre a câmera e o ponto observado na água, a superfície passa gradualmente ao modelo distante. Aos 185 m só o modelo distante permanece.

### Comparação no Chrome com GeForce RTX 3070

O teste fixa a câmera e o relógio da cena entre as imagens de cada par. Para medir o desenho de um quadro, alterna o reflexo em blocos de dez quadros e coleta 120 consultas de tempo da GPU por variante depois do aquecimento. A tabela mostra medianas do desenho completo em milissegundos. O efeito fica desligado na primeira coluna de cada resolução.

| Vista | 1080p sem | 1080p com | 4K sem | 4K com |
| --- | ---: | ---: | ---: | ---: |
| Cargueiro | 1,421 | 1,692 | 3,757 | 4,108 |
| Guindaste | 1,312 | 1,496 | 3,526 | 3,701 |
| Cidade à noite | 1,398 | 1,655 | 3,449 | 3,862 |
| Tempestade | 0,985 | 1,164 | 2,897 | 3,143 |
| Mercado | 2,326 | 2,305 | 6,106 | 6,075 |

Na primeira rodada em 4K com reflexo, o percentil 95 do tempo de GPU chegou a 15,24 ms na cidade à noite e 15,65 ms na tempestade. Ao repetir essas cenas, caiu para 4,24 e 5,02 ms. A causa dessa variação ficou indeterminada. As medianas das duas rodadas diferiram em menos de 0,18 ms nessas cenas.

Na arena do Mercado, os JPEGs foram idênticos e as duas variantes usaram 198 chamadas de desenho. Pausa, mapa e foto parada produziram zero capturas em dez quadros cada. Inclinar a câmera de foto em 32° produziu uma captura. A primeira ativação do reflexo e a troca de climas não aumentaram o número de programas WebGL.

Uma segunda verificação fez Íris atravessar a água por 192 quadros, passando da tarde para noite, tempestade e tarde. O teste usa uma atualização de jogo de 1/90 s por chamada de animação, sem HUD nem resolução dinâmica. A cadência média observada foi de 148 FPS em 1080p e 108 FPS em 4K, com intervalos máximos de 18,2 e 24,3 ms. É uma amostra curta de renderização no Chrome sem janela.

Para repetir as medições em uma máquina com Chrome e RTX, use os comandos abaixo. Os pares, o enquadramento inclinado e o relatório `status.json` ficam em `output/mirror/`.

```sh
node --import tsx --test tests/mirror.test.ts
node tools/mirror.mjs --timing
node tools/mirror.mjs --4k --timing
node tools/mirror.mjs --4k --timing --repeat luzes chuva centro
```
