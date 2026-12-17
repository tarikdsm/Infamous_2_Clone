# Arte e som de Linha Viva

Íris, a cidade de Porto Âmbar e as máquinas de treino foram construídas para este jogo. A equipe desenhou a geometria, os materiais, a animação e os efeitos por código em TypeScript e GLSL. A arte da abertura e três panoramas de céu foram gerados com a ferramenta de imagens integrada ao Codex. A protagonista, os prédios, as serras e as ruas jogáveis são modelos tridimensionais. Os desenhos do logotipo e dos ícones são vetoriais.

## Recursos

| Recurso | Como foi produzido |
| --- | --- |
| [Íris](heroina.md) e [máquinas](maquinas.md) | Geração de malha e animação procedural local |
| [Ambiente](cidade.md), [moradores](vida.md) e [trânsito](transito.md) | Planta determinística, lotes de malhas, instâncias e texturas procedurais |
| [Letreiro e comandos](../src/ui/art.ts) | Vetores SVG originais |
| [Capa](../public/art/porto.webp) e [céus](../src/render/sky.ts) | Ilustrações geradas a partir de texto, convertidas em WebP com FFmpeg |
| [Efeitos sonoros](../src/audio/index.ts) | Síntese em Web Audio com ruído filtrado, osciladores, reverberação e panorâmica em tempo real |
| Três faixas instrumentais | [Google Lyria 4](https://openrouter.ai/google/lyria-4) via OpenRouter. Arquivos MP3 estéreo a 48 kHz preparados para reprodução local |

O jogo não consulta um serviço de geração de conteúdo. As descrições usadas na produção estão reproduzidas abaixo para manter um registro da direção de arte. As descrições musicais expressam a intenção, sem garantir que afinação ou andamento da gravação coincidam com cada parâmetro solicitado.

### Dependências distribuídas no navegador

- [Three.js](../public/licenses/three.txt) sob licença MIT.
- [Barlow](../public/licenses/Barlow.txt) e [Barlow Condensed](../public/licenses/BarlowCondensed.txt) sob licença SIL Open Font License.
- Os avisos dessas dependências se aplicam aos seus respectivos componentes. O código e os recursos específicos do jogo não receberam licença geral de redistribuição.

## Descrições fornecidas ao gerador de imagens

### [Tela inicial](../public/art/porto.webp)

<details><summary>Texto de geração</summary>

Create original, spectacular 16:9 widescreen key art for the title screen of an original premium third-person parkour action game. A single full bleed cinematic illustration, NO lettering, logos, labels, menus, UI or borders. Awe inspiring high end game art direction with painterly brush texture and very fine tactile detail, strong bold shapes, realistic anatomy, dramatic cinematic atmosphere, slight graphic print/grain quality.
Composition crucial: the LEFT 40 percent is calm, dark petrol-blue desaturated distant rooftops in deep shadow and dark storm cloud, low contrast negative space for separately added typography, no subject there. The real focal point is at x=72%, y=48%, a large iconic athletic adult Brazilian woman in a low dynamic grounded runner's three-quarter crouch / balancing on a high industrial power cable over the city. Seen from a low angle, rear three-quarter view looking left towards the bright bay, visible side of her determined face, brown skin, subtle dark work half-mask covering lower face, short black braids. Very distinctive bright saffron yellow ochre oversized HOOD UP and cropped technical yellow utility jacket with charcoal black textile lower back, simple small abstract broken ring crossed by a lightning slash on her upper back, short orange scarf whipping behind, black cargo trousers and reinforced sneakers, high-detail improvised metal forearm conductors, small branching cyan electric arcs connecting her glove to cable, copper coils & tactile seams. Her pose and wind convey precise balance and explosive movement. She is very large, occupying the right half of frame with hood entirely inside the frame; clear silhouette against the glow. Believable anatomy, hands and gesture.
Below and beyond her, an immersive layered Brazilian tropical harbor metropolis after heavy rain at golden hour: dramatic sunbreak in huge gold-edged storm clouds behind heroine centered at x=65%, shafts of light on blue sea, high densely layered terracotta and turquoise colonial facades, palm trees, orange dock cranes and towers, sagging power lines crossing diagonally from foreground into depth, sunlit sea mist and distant mountains. Warm saffron orange, amber, rich ink turquoise, petrol blue shadows, glowing cyan details. Keep brightest sky and all highlights on the right. No other people, no vehicles in foreground, no typography.

</details>

### [Entardecer](../public/art/ceu.webp)

<details><summary>Texto de geração</summary>

Original premium videogame sky texture. Strict 2:1 wide 360-degree equirectangular latitude-longitude seamless sky panorama for a 3D sky dome. A real environment sphere texture, no border, no lettering. Horizon perfectly flat at EXACT vertical middle, uninterrupted horizon of hazy distant open ocean, NO land, no buildings, birds, people, objects, hulls, mountains or trees anywhere. Upper half is 100% SKY. Bottom half is just a calm muted teal ocean, unimportant. Sky is the hero of the shot. A luminous cinematic golden late afternoon after a tropical summer rainstorm in the South Atlantic, Brazil. Above horizon, expansive, rich medium petrol blue sky with beautifully detailed layered low clusters of luminous cumulus clouds brilliantly edge-lit in warm gold, ivory and peach. A gap in the clouds with crepuscular god rays and a small glowing sun EXACTLY in the center horizontally at about 33 percent down from top (30 degrees above horizon). Light falls from the sun. Silver lining, distinct light and deep cool indigo shadows giving massive clouds volume at the far left and right. Soft, radiant, grand, adventurous, believable, high contrast, atmospheric perspective. Enough blue sky to breathe, a sense of altitude. No black night sky. Zenith top edge stretches to a uniform clear deep blue-green, the left and rightmost edges must join continuously. Naturalistic detailed painted environment art, subtle stylized color grading with dramatic light, high dynamic range appearance, finely detailed light on vapor. No artificially noisy texture, no sun flare rings, no graphic design, NO text.

</details>

### [Noite](../public/art/noite.webp)

<details><summary>Texto de geração</summary>

Original premium videogame sky environment texture. Exact 2:1 widescreen 360 degree equirectangular seamless panorama. Endless moonlit Atlantic ocean horizon perfectly straight across image at middle. NO land, buildings, trees, boats or shores. No people, no lettering. Looking at a beautiful open tropical midnight sky over a deep blue sea, small crisp silver full moon centered horizontally and 32% down from top, partly veiled by wisps of silver-edged vapor behind a gap in a bank of fluffy cumulus clouds. Rich atmospheric dimensional storm clouds at far left and far right, break of deeper starry sky in the middle and above. Cool silver light on blue-violet layered clouds, reflected shimmering silver on night sea below. Deep indigo to petrol blue to blue-black gradient sky dotted with a sparse number of precise tiny real stars, dark upper sky, photoreal detailed high-end cinematic painted sky texture, calm and adventurous. Blend left and right edges to form a panorama. No black border, no graphic design, no text, no lens flare, no mountains, no aurora.

</details>

### [Chuva](../public/art/tempestade.webp)

<details><summary>Texto de geração</summary>

Original premium videogame sky environment texture. Exact 2:1 wide 360-degree equirectangular seamless panorama. Endless ocean horizon perfectly straight across exact vertical middle. NO land, buildings, trees, boats or shores. No people, no lettering. Dramatic storm front on a tropical sea, epic summer downpour, looking up from the water at looming, dark, immensely detailed slate blue storm shelf cumulonimbus and incredibly layered clouds churning above rain curtains over the horizon. Distant horizon glows with a silver sky break of light behind the storm at horizontal center. Turquoise-blue sea below in the bottom half only. Cool atmospheric perspective, rich muted steel blue and muted petrol, subtle blue-grey gradients, deep navy upper sky. Moody high contrast varied painterly realistic cinematic light, physical summer tropical rainstorm. Uniform color at left/right edges for seamless repeat. No visible sun, no moon, no lightning bolts, no artificial light or orange, no photography border, graphics, UI or text.

</details>

## Descrições fornecidas ao gerador de música

### [Exploração](../public/music/baia.mp3) • 2 min 58 s

<details><summary>Texto de geração</summary>

Compose a completely original instrumental video game soundtrack. No vocals or speech of any kind, no imitation or samples of existing songs, absolutely no lyrics. This is a game score for an agile rooftop free-runner with electric powers in a Brazilian coastal city after the rain. Distinctive musical identity that fuses intimate hand-played Brazilian percussion and rich organic instruments with textural electronic breakbeats and deep analog synthesis. Professional, spacious, wide stereo, warm, clear, tasteful restraint with space left for foreground game sound effects. Key D minor, 4/4. The four-note signature motif is D, F, A, E, played in syncopation with a pause before the final note. No trailer hits, no dialogue, no sirens, no overbearing lead. Instrumental only. EXPLORATION theme, around 3 minutes. 102 BPM, propulsive yet spacious and emotionally resonant, sunbeams through clouds, wind and soaring freedom. Start with a brief atmospheric intro of shimmering e-bow electric guitar harmonics, thumb-muted nylon guitar and warm tape-textured synth pads. Build into a rolling precise groove: deep rounded sub bass, syncopated rim clicks, dusty broken drumbeat, delicate agogo, organic shakers and layered pandeiro. Pass the four-note motif subtly from a plucked electric kalimba to an airy synth arpeggio with rhythmic delay. Let strings rise in the middle, a quieter interlude, return to the groove, finish sustained in D minor. Keep moving and uplifting, never frantic. No singing.

</details>

### [Combate](../public/music/carga.mp3) • 1 min 58 s

<details><summary>Texto de geração</summary>

Compose a completely original instrumental video game soundtrack. No vocals or speech of any kind, no imitation or samples of existing songs, absolutely no lyrics. This is a game score for an agile rooftop free-runner with electric powers in a Brazilian coastal city after the rain. Distinctive musical identity that fuses intimate hand-played Brazilian percussion and rich organic instruments with textural electronic breakbeats and deep analog synthesis. Professional, spacious, wide stereo, warm, clear, tasteful restraint with space left for foreground game sound effects. Key D minor, 4/4. The four-note signature motif is D, F, A, E, played in syncopation with a pause before the final note. No trailer hits, no dialogue, no sirens, no overbearing lead. Instrumental only. COMBAT theme. 136 BPM. About 2 minutes. Begin immediately with a high-energy, propulsive, organic breakbeat. Fierce precise rhythm of heavy surdo, dry crunchy snare, hand percussion and low staccato cello spiccato under an elastic distorted synth bass riff. The four-note motif calls and answers in glassy struck metal and a gritty low synth ostinato, growling with each offbeat. Sense of danger, acrobatic aerial action, intricate syncopation. Evolving musical variations, no dramatic tempo changes, a short tense breakdown to the bass and hand drums before a final energetic reprise. Loop-friendly sustained pace, feel human, powerful but clean.

</details>

### [Provas](../public/music/pulso.mp3) • 1 min 57 s

<details><summary>Texto de geração</summary>

Compose a completely original instrumental video game soundtrack. No vocals or speech of any kind, no imitation or samples of existing songs, absolutely no lyrics. This is a game score for an agile rooftop free-runner with electric powers in a Brazilian coastal city after the rain. Distinctive musical identity that fuses intimate hand-played Brazilian percussion and rich organic instruments with textural electronic breakbeats and deep analog synthesis. Professional, spacious, wide stereo, warm, clear, tasteful restraint with space left for foreground game sound effects. Key D minor, 4/4. The four-note signature motif is D, F, A, E, played in syncopation with a pause before the final note. No trailer hits, no dialogue, no sirens, no overbearing lead. Instrumental only. TIME TRIAL high-speed traversal music. 153 BPM, 2 minutes. Kinetic Brazilian drum and bass, gorgeously fluid, sunlit, bright and euphoric. Immediate clear drum pickup into liquid breakbeats, a light syncopated nylon guitar, luscious pads and deep buoyant rolling sub bass, subtle berimbau metallic attack accenting the groove. Play the four-note melody with a crystalline bell synth in syncopation, octave delay, evolving over D minor 9, Bb major 7, F major 9, C add9. Flow without breaks or large drops, slight halftime turnaround in the middle then accelerate into a thrilling soaring reprise. Loopable game music.

</details>
