# Ferramentas em massa para sites e lojas virtuais

Ferramenta web para tratar imagens e PDFs em lote, **100% no navegador**: nenhum arquivo sai da máquina de quem usa até
o download do resultado. Não tem backend nem build — é um `index.html` estático com algumas bibliotecas
auto-hospedadas em `vendor/`.

No ar em <https://webp.davidwilliam.studio>.

## Funções

### Imagens
- Converte em massa para **WebP** (Canvas API) ou **AVIF** (encoder WASM `@jsquash/avif`, rodando num Web Worker).
- Qualidade ajustável e redimensionamento opcional por lado máximo.
- **SEO & metadados**: a partir de uma palavra-chave e de templates (`{keyword}`, `{Keyword}`, `{n}`, `{n2}`, `{total}`…)
  gera nome de arquivo (slug), title, alt e descrição para todas as imagens, com edição individual.
- Exporta `metadados.csv` (colunas `file_name, title, alt_text, description`, pronto para WP All Import / Media Library
  Assistant) e `metadados.json`, também incluídos no `.zip`.
- **Tamanhos responsivos**: gera cada imagem em várias larguras (padrão 480/800/1200/1600 + a original, sem
  ampliar), em um formato ou em AVIF + WebP de reserva, e monta o HTML pronto (`<picture>` ou `<img srcset>`, com
  `sizes`, `width`/`height`, alt e title do SEO). O botão `</>` de cada linha copia o HTML; o `.zip` traz um
  `picture.html` com todos.
- **Enviar para o WordPress**: sobe as imagens convertidas direto pra biblioteca de mídia pela API REST, com title,
  alt e descrição, usando uma senha de aplicativo (Usuários → Perfil → Senhas de aplicativo; exige HTTPS). Os
  arquivos vão do navegador direto pro site. A senha só fica salva no navegador se a opção "lembrar" for marcada.

### Recortar
- Modos: **Proporção** (1:1, 4:5, 9:16, 16:9, 1.91:1… ou personalizada), **Tamanho exato** (px),
  **Manter largura** (corta só em cima/embaixo) e **Manter altura** (corta só nas laterais).
- **Ponto do corte** numa grade 3×3, mais ponto de foco por imagem clicando na prévia.
- **Cortar sobra** ou **Ampliar área com fundo** (a imagem inteira cabe no quadro e o resto vira fundo: branco,
  cor da borda automática, transparente, preto ou cor personalizada).
- Saída no formato original, WebP, JPG, PNG ou AVIF.

### Contraste
Verificador de contraste de cores pela WCAG 2.2:
- **Por cor**: cor do texto e do fundo (seletor, hex ou conta-gotas da tela no Chrome/Edge), razão de contraste,
  os critérios texto normal AA/AAA, texto grande AA/AAA e componentes de interface (1.4.11), e prévia ao vivo.
  Quando não passa, sugere a cor mais próxima (só mais clara ou mais escura) que passa no AA, ou no AAA.
- **Análise geral da imagem**: varre a imagem em blocos, identifica os trechos com texto (duas cores bem separadas,
  em manchas contínuas, com o traço entrando e saindo) e mede o contraste de cada um. Mostra um veredito (bom /
  atenção / insuficiente), a proporção de trechos em cada nível, um mapa verde/amarelo/vermelho sobre a imagem e as
  áreas problemáticas numeradas, cada uma clicável. Foto, degradê, textura e bordas simples ficam de fora.
- **Por imagem**: extrai as cores principais de um print/banner (inclusive as de pouca área, como a de um texto),
  lista as combinações entre elas com o nível de cada uma, e permite clicar na imagem pra pegar a cor do texto e a
  do fundo, com lupa ampliada pra acertar letras finas.

### PDF
Compressão em três níveis:
- **Baixa** — recomprime só as imagens internas, qualidade alta. Texto continua selecionável.
- **Recomendada** — interpreta o content stream (inclusive Form XObjects) para descobrir o tamanho real de exibição de
  cada imagem e reamostra para 150 DPI efetivos. Trata imagens com transparência (`/SMask`) e perfis ICC.
  Texto continua selecionável.
- **Máxima** — rasteriza cada página (pdf.js) e remonta o PDF. Menor arquivo, mas o texto vira imagem.

Imagens em CMYK, com máscara de recorte (`/Mask`) ou já em CCITT/JBIG2/JPEG2000 ficam intocadas por segurança.

### Áudio
Para áudios do WhatsApp (`.opus`/`.ogg`) e outros formatos (`.m4a`, `.mp3`, `.wav`, `.aac`, `.webm`):
- **Converter para MP3** — LAME (`@breezystack/lamejs`) num Web Worker. Presets Voz (64 kbps mono), Padrão (128 kbps)
  e Alta (192 kbps), 44,1 kHz. A decodificação usa o `decodeAudioData` do navegador; se ele não abrir Ogg Opus
  (Safari antigo), entra o `ogg-opus-decoder` (WASM), carregado só nessa hora.
- **Transcrever** — Whisper via `transformers.js` num Web Worker, com WebGPU quando existe (cai pra WASM se não).
  O áudio não sai da máquina; só o modelo vem da internet (Hugging Face), na 1ª vez, e fica no Cache Storage do
  navegador. Duas opções: **Precisa** (padrão, `whisper-small`, ~410 MB) e **Leve** (`whisper-base`, ~140 MB, erra
  bem mais). Áudios longos são divididos em blocos de 30 s com 5 s de sobreposição; repetições em loop típicas do
  Whisper ("que ter que ter…") são limpas automaticamente. O texto aparece enquanto transcreve, pode ser editado, e
  sai como `.txt` ou `.srt` (legenda com tempos). O `.zip` junta os MP3, `.txt` e `.srt`.

### Fatias
Para e-mail marketing: pega a arte inteira (JPG/PNG exportado do Photoshop) e gera o HTML de fatias com links, sem os
espaços que o "Salvar para Web" do Photoshop deixa em alguns leitores de e-mail.
- **Cortes em grade**: linha horizontal atravessa a arte toda; linha vertical vale só dentro de uma faixa. Arraste para
  ajustar, setas movem 1 px (Shift, 10 px), duplo clique/Delete remove, Ctrl/Cmd+Z desfaz. **Sugerir cortes** acha as
  faixas de cor lisa entre as seções. Atalhos: `S` seleciona, `H` corte horizontal, `V` corte vertical.
- **Lista de fatias** com link e texto alternativo de cada uma (links sem `https://` são completados).
- **HTML à prova de cliente de e-mail**: cada faixa é uma linha de tabela (sem `rowspan`/`colspan`), `<img>` com
  `display:block`, `border:0` e `width`/`height`, sem espaço entre as tags do `<td>`, wrapper para Outlook (MSO),
  pré-cabeçalho opcional e `color-scheme: light`. Fatias de cor lisa viram `<td bgcolor>` em vez de imagem.
- **Retina**: a arte pode ter 1200 px e o e-mail 600 px; as imagens saem em alta resolução (ou reduzidas, à escolha).
  Layout **responsivo** (encolhe no celular) ou **fixo**.
- Saída em JPG, PNG ou WebP, com o endereço (URL) onde as imagens serão hospedadas. Pré-visualização em computador e
  celular dentro da própria página, checagem (alt faltando, HTML > 100 KB que o Gmail corta, peso, WebP) e `.zip` com
  `index.html` + `images/`.

## Estrutura

```
index.html              app inteiro (HTML, CSS e a lógica de cada aba)
manifest.webmanifest    PWA
icon-*.png              ícones
.htaccess               MIME de .wasm/.mjs para hospedagem Apache (não usado no nginx)
vendor/avif/            @jsquash/avif 2.1.1 (encoder WASM) + wrapper/worker próprios
vendor/audio/           lamejs (MP3), ogg-opus-decoder (reserva p/ Opus) + workers próprios
  mp3-worker.js         codificação MP3
  whisper-worker.js     transcrição (importa transformers.js do jsDelivr)
vendor/pdf/             pdf-lib 1.17.1, pdf.js 4.10.38 + motor de compressão próprio
  compress.js           níveis Baixa/Recomendada (roda no worker)
  content-ops.js        interpretador mínimo de content stream (DPI efetivo)
  rasterize.js          nível Máxima (thread principal)
  worker.js             worker dos níveis Baixa/Recomendada
deploy/
  deploy.sh             publica no servidor (backup, rsync, nginx, verificação)
  stamp.py              carimba os imports com o hash do conteúdo (?v=…)
  docker-compose.yml    e nginx.conf: configuração usada em produção
```

## Rodar localmente

Qualquer servidor estático serve (workers de módulo não funcionam via `file://`):

```bash
python3 -m http.server 8080
```

## Deploy

Produção roda num container `nginx:alpine` atrás do Nginx Proxy Manager + Cloudflare Tunnel. No servidor, os arquivos
do site ficam em `./site` ao lado do `docker-compose.yml` (ver `deploy/`).

Para publicar, commite e rode:

```bash
./deploy/deploy.sh
```

O script carimba as versões, exige o git limpo (o que vai pro ar é o que está no GitHub), guarda um backup do site
atual em `~/webp-backups` no servidor (os 10 últimos), sincroniza os arquivos com rsync, atualiza o `nginx.conf`
se ele mudou (testando com `nginx -t` antes de recarregar) e confere hash a hash. `--dry-run` mostra o que mudaria
sem enviar nada. Servidor, chave e URL podem ser trocados por variáveis (`DEPLOY_HOST`, `DEPLOY_KEY`, `DEPLOY_DIR`,
`DEPLOY_CONTAINER`, `DEPLOY_URL`).

### Cache

- Os imports internos (`vendor/pdf`, `vendor/avif` e os workers chamados pelo `index.html`) levam `?v=<hash do
  conteúdo>`. Quem atualiza é o `deploy/stamp.py`, em cadeia (mudou `compress.js` → muda o `worker.js` que o importa →
  muda o `index.html`). Rode `python3 deploy/stamp.py` antes de commitar; o `deploy.sh` também roda.
- O `nginx.conf` manda `Cache-Control: no-cache` no HTML e no manifest. Se uma regra da Cloudflare forçar cache longo
  de HTML, ela tem prioridade: nesse caso o deploy avisa e é preciso purgar `/` e `/index.html` no painel.
- O `.mjs` precisa do MIME `application/javascript` no nginx; sem isso o pdf.js (nível Máxima) não carrega.

## Bibliotecas de terceiros

| Biblioteca | Versão | Licença |
|---|---|---|
| [pdf-lib](https://github.com/Hopding/pdf-lib) | 1.17.1 | MIT (`vendor/pdf/pdf-lib.LICENSE.md`) |
| [pdf.js](https://github.com/mozilla/pdf.js) | 4.10.38 | Apache-2.0 (`vendor/pdf/pdfjs/LICENSE`) |
| [@jsquash/avif](https://github.com/jamsinclair/jSquash) | 2.1.1 | Apache-2.0 (`vendor/avif/LICENSE`) |
| [JSZip](https://stuk.github.io/jszip/) | 3.10.1 | MIT / GPLv3 (carregado do cdnjs) |
| [@breezystack/lamejs](https://github.com/breezystack/lamejs) | 1.2.7 | LGPL-3.0 (`vendor/audio/lamejs.LICENSE`, arquivo sem modificações) |
| [ogg-opus-decoder](https://github.com/eshaz/wasm-audio-decoders) | 1.7.5 | MIT |
| [transformers.js](https://github.com/huggingface/transformers.js) | 4.3.2 | Apache-2.0 (carregado do jsDelivr) |
| Modelos [Whisper](https://huggingface.co/onnx-community/whisper-small) (OpenAI, ONNX por onnx-community) | small / base | MIT (baixados do Hugging Face) |
